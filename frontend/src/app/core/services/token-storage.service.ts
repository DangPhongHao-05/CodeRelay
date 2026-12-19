import { Injectable } from '@angular/core';
import { STORAGE_KEY } from '../constants/storage-key';

@Injectable({ providedIn: 'root' })
export class TokenStorageService {
  getAccessToken(): string | null {
    return localStorage.getItem(STORAGE_KEY.ACCESS_TOKEN);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(STORAGE_KEY.REFRESH_TOKEN);
  }

  setTokens(accessToken?: string | null, refreshToken?: string | null): void {
    if (accessToken) {
      localStorage.setItem(STORAGE_KEY.ACCESS_TOKEN, accessToken);
    }
    if (refreshToken) {
      localStorage.setItem(STORAGE_KEY.REFRESH_TOKEN, refreshToken);
    }
  }

  clearTokens(): void {
    localStorage.removeItem(STORAGE_KEY.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEY.REFRESH_TOKEN);
  }

  hasTokens(): boolean {
    return Boolean(this.getAccessToken() || this.getRefreshToken());
  }
}
