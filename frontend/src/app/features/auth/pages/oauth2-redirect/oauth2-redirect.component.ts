import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { AuthApiService } from '../../services/auth-api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-oauth2-redirect',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <main class="center-screen">
      <div class="lg-ui-card lg-ui-card--window lg-ui-card--elevated status-card">
        <h1 class="ui-title-2">
          {{
            isProcessing()
              ? 'Đang xử lý đăng nhập ' + providerLabel() + '…'
              : 'Đăng nhập ' + providerLabel() + ' không thành công'
          }}
        </h1>

        @if (isProcessing()) {
          <div class="status-card__body">
            <div class="status-circle">
              <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
            </div>
            <p class="ui-callout text-muted">
              Vui lòng đợi trong giây lát, hệ thống đang đồng bộ và xác thực thông tin tài khoản của bạn.
            </p>
          </div>
        } @else {
          <div class="status-card__body">
            <div class="status-circle status-circle--danger">
              <app-icon name="error" [size]="24" />
            </div>
            <div class="lg-alert" data-tone="danger" role="alert" style="width: 100%; text-align: left;">
              <div class="lg-alert__body">{{ errorMessage() }}</div>
            </div>
            <div class="status-actions">
              <a routerLink="/signin" class="lg-btn lg-btn-accent lg-btn-lg lg-btn-block">
                <app-icon name="login" [size]="16" />
                <span>Về trang Đăng nhập</span>
              </a>
              <a routerLink="/signup" class="lg-btn lg-btn-secondary lg-btn-lg lg-btn-block">
                <app-icon name="person_add" [size]="16" />
                <span>Về trang Đăng ký</span>
              </a>
            </div>
          </div>
        }
      </div>
      <footer class="screen-footer">CodeRelay — Lập trình tiếp sức</footer>
    </main>
  `,
})
export class OAuth2RedirectComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authApi = inject(AuthApiService);
  private readonly authService = inject(AuthService);

  private hasExecuted = false;

  readonly errorMessage = signal<string | null>(null);
  readonly isProcessing = signal<boolean>(true);
  readonly providerLabel = signal<string>('Google');

  ngOnInit(): void {
    if (this.hasExecuted) {
      return;
    }
    this.hasExecuted = true;

    const params = this.route.snapshot.queryParamMap;
    const authCode = params.get('authorization-code');
    const provider = (params.get('provider') || 'google').toLowerCase();
    const errorParam = params.get('error-message');

    this.providerLabel.set(provider === 'mezon' ? 'Mezon' : 'Google');

    if (errorParam) {
      this.errorMessage.set(decodeURIComponent(errorParam));
      this.isProcessing.set(false);
      return;
    }

    if (!authCode) {
      this.errorMessage.set('Mã xác thực OAuth không hợp lệ hoặc đã hết hạn.');
      this.isProcessing.set(false);
      return;
    }

    void this.exchangeCode(provider, authCode);
  }

  private async exchangeCode(provider: string, authCode: string): Promise<void> {
    try {
      const response = await this.authApi.exchangeOAuth(provider, {
        oauth_authorization_code: authCode,
      });

      if (response.success && response.data) {
        await this.authService.loginWithTokens(
          response.data.access_token,
          response.data.refresh_token
        );
        await this.router.navigateByUrl('/', { replaceUrl: true });
      } else {
        this.errorMessage.set(
          response.message || `Xác thực tài khoản ${this.providerLabel()} thất bại.`
        );
        this.isProcessing.set(false);
      }
    } catch (err: unknown) {
      this.isProcessing.set(false);
      this.errorMessage.set(
        extractErrorMessage(
          err,
          `Đã có lỗi xảy ra khi hoàn tất đăng nhập với ${this.providerLabel()}.`
        )
      );
    }
  }
}
