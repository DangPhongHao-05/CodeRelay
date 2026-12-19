import { HttpBackend, HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ResponseDTO } from '../models/response-dto.model';
import { TokenStorageService } from './token-storage.service';

export type RefreshOutcome = 'refreshed' | 'invalid' | 'network_error';

interface RefreshTokenResponseData {
  access_token: string;
  refresh_token: string;
}

const AUTH_REFRESH_PATH = '/api/auth/refresh';
const PUBLIC_AUTH_PATHS = [
  '/api/auth/signin',
  '/api/auth/signup',
  AUTH_REFRESH_PATH,
  '/api/auth/google/',
  '/api/auth/mezon/',
];
const LOGIN_PAGE_URL = '/signin';
const REFRESH_LOCK_NAME = 'coderelay_auth_refresh';
export const ACCESS_TOKEN_EXPIRY_BUFFER_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class TokenRefreshService {
  private readonly rawHttp: HttpClient;
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly router = inject(Router);

  private refreshPromise: Promise<RefreshOutcome> | null = null;

  readonly logout$ = new Subject<void>();

  constructor(httpBackend: HttpBackend) {
    // Bypass all interceptors when refreshing tokens
    this.rawHttp = new HttpClient(httpBackend);
  }

  isAuthPublicPath(url: string): boolean {
    let pathname = url;
    try {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        pathname = new URL(url).pathname;
      } else {
        pathname = url.split('?')[0];
      }
    } catch {
      pathname = url.split('?')[0];
    }

    const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
    return PUBLIC_AUTH_PATHS.some((prefix) =>
      prefix.endsWith('/')
        ? normalized.startsWith(prefix)
        : normalized === prefix || normalized.startsWith(`${prefix}?`)
    );
  }

  isJwtExpiredOrExpiringSoon(
    token: string,
    bufferMs: number = ACCESS_TOKEN_EXPIRY_BUFFER_MS
  ): boolean {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded)) as { exp?: unknown };
      if (typeof payload.exp !== 'number') return true;
      return Date.now() >= payload.exp * 1000 - bufferMs;
    } catch {
      return true;
    }
  }

  ensureRefreshed(sentAccessToken?: string | null): Promise<RefreshOutcome> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.performRefresh(sentAccessToken).finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  forceLogout(): void {
    this.tokenStorage.clearTokens();
    this.logout$.next();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth:logout'));
      if (window.location.pathname !== LOGIN_PAGE_URL) {
        void this.router.navigateByUrl(LOGIN_PAGE_URL, { replaceUrl: true });
      }
    }
  }

  private async withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(REFRESH_LOCK_NAME, fn);
    }
    return fn();
  }

  private async performRefresh(sentAccessToken?: string | null): Promise<RefreshOutcome> {
    const initialRefreshToken = this.tokenStorage.getRefreshToken();
    if (!initialRefreshToken) {
      return 'invalid';
    }

    return this.withRefreshLock(async () => {
      const latestRefreshToken = this.tokenStorage.getRefreshToken();
      const latestAccessToken = this.tokenStorage.getAccessToken();

      if (!latestRefreshToken) {
        return 'invalid';
      }

      // Another request/tab already rotated the tokens while we waited or while in flight.
      const accessChanged = Boolean(
        sentAccessToken && latestAccessToken && latestAccessToken !== sentAccessToken
      );
      const refreshChanged = latestRefreshToken !== initialRefreshToken;
      if (
        (accessChanged || refreshChanged) &&
        latestAccessToken &&
        !this.isJwtExpiredOrExpiringSoon(latestAccessToken, 5_000)
      ) {
        return 'refreshed';
      }

      try {
        const baseUrl = environment.apiUrl.replace(/\/+$/, '');
        const response = await firstValueFrom(
          this.rawHttp.post<ResponseDTO<RefreshTokenResponseData>>(
            `${baseUrl}${AUTH_REFRESH_PATH}`,
            null,
            {
              headers: new HttpHeaders({
                'X-Refresh-Token': latestRefreshToken,
              }),
            }
          )
        );

        if (!response?.success || !response.data?.access_token) {
          return 'invalid';
        }

        this.tokenStorage.setTokens(
          response.data.access_token,
          response.data.refresh_token || null
        );
        return 'refreshed';
      } catch (err: unknown) {
        if (err instanceof HttpErrorResponse) {
          if (err.status === 400 || err.status === 401 || err.status === 403) {
            return 'invalid';
          }
          return 'network_error';
        }
        return 'network_error';
      }
    });
  }
}
