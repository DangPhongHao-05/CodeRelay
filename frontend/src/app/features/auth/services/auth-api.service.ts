import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_AUTH } from '../../../core/interceptors/auth-http-context';
import { ResponseDTO } from '../../../core/models/response-dto.model';
import { TokenStorageService } from '../../../core/services/token-storage.service';
import {
  ChangePasswordRequest,
  OAuthExchangeRequest,
  SendVerificationCodeRequest,
  SignInRequest,
  SignInResponse,
  SignUpRequest,
  SignUpResponse,
  UpdateProfileRequest,
  UserProfile,
  VerifyEmailRequest,
} from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly baseUrl = environment.apiUrl.replace(/\/+$/, '');

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  signIn(request: SignInRequest): Promise<ResponseDTO<SignInResponse>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<SignInResponse>>(this.url('/api/auth/signin'), request, {
        context: new HttpContext().set(SKIP_AUTH, true),
      })
    );
  }

  signUp(request: SignUpRequest): Promise<ResponseDTO<SignUpResponse>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<SignUpResponse>>(this.url('/api/auth/signup'), request, {
        context: new HttpContext().set(SKIP_AUTH, true),
      })
    );
  }

  exchangeOAuth(
    provider: string,
    request: OAuthExchangeRequest
  ): Promise<ResponseDTO<SignInResponse>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<SignInResponse>>(
        this.url(`/api/auth/${encodeURIComponent(provider)}/exchange`),
        request,
        {
          context: new HttpContext().set(SKIP_AUTH, true),
        }
      )
    );
  }

  signOut(): Promise<void> {
    const refreshToken = this.tokenStorage.getRefreshToken();
    const headers = refreshToken
      ? new HttpHeaders({ 'X-Refresh-Token': refreshToken })
      : undefined;

    return firstValueFrom(
      this.http.post<void>(this.url('/api/auth/signout'), null, { headers })
    );
  }

  getCurrentUser(): Promise<ResponseDTO<UserProfile>> {
    return firstValueFrom(
      this.http.get<ResponseDTO<UserProfile>>(this.url('/api/auth/user'))
    );
  }

  validate(): Promise<void> {
    return firstValueFrom(this.http.post<void>(this.url('/api/auth/validate'), null));
  }

  updateProfile(request: UpdateProfileRequest): Promise<ResponseDTO<UserProfile>> {
    return firstValueFrom(
      this.http.put<ResponseDTO<UserProfile>>(this.url('/api/auth/profile'), request)
    );
  }

  changePassword(request: ChangePasswordRequest): Promise<ResponseDTO<void>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<void>>(this.url('/api/auth/change-password'), request)
    );
  }

  sendEmailVerification(
    request?: SendVerificationCodeRequest
  ): Promise<ResponseDTO<string>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<string>>(
        this.url('/api/auth/email/send-verification'),
        request ?? {}
      )
    );
  }

  verifyEmail(request: VerifyEmailRequest): Promise<ResponseDTO<UserProfile>> {
    return firstValueFrom(
      this.http.post<ResponseDTO<UserProfile>>(this.url('/api/auth/email/verify'), request)
    );
  }
}
