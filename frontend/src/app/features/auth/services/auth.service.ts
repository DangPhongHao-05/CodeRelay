import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TokenRefreshService } from '../../../core/services/token-refresh.service';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import { SignInRequest, UserProfile } from '../models/auth.model';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly authApi = inject(AuthApiService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly tokenRefresh = inject(TokenRefreshService);
  private readonly destroyRef = inject(DestroyRef);

  private initialized = false;

  readonly user = signal<UserProfile | null>(null);
  readonly isInitializing = signal<boolean>(true);

  constructor() {
    this.tokenRefresh.logout$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.user.set(null);
      });
  }

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    if (!this.tokenStorage.hasTokens()) {
      this.isInitializing.set(false);
      return;
    }

    try {
      // GET /api/auth/user validates access token directly (and refreshes proactively/on 401 via authInterceptor)
      await this.refreshUserProfile();
    } catch {
      this.user.set(null);
    } finally {
      this.isInitializing.set(false);
    }
  }

  async signin(credentials: SignInRequest): Promise<UserProfile> {
    const { data } = await this.authApi.signIn(credentials);
    this.tokenStorage.setTokens(data.access_token, data.refresh_token);
    return this.refreshUserProfile();
  }

  async loginWithTokens(accessToken: string, refreshToken: string): Promise<UserProfile> {
    this.tokenStorage.setTokens(accessToken, refreshToken);
    return this.refreshUserProfile();
  }

  async signout(): Promise<void> {
    try {
      await this.authApi.signOut();
    } catch {
      // Ignore API logout failures so local session is always cleared
    } finally {
      this.tokenStorage.clearTokens();
      this.user.set(null);
    }
  }

  updateUser(updatedUser: UserProfile): void {
    this.user.set(updatedUser);
  }

  async refreshUserProfile(): Promise<UserProfile> {
    const response = await this.authApi.getCurrentUser();
    this.user.set(response.data);
    return response.data;
  }
}
