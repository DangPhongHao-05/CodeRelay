import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { ThemeService } from '../../../../core/services/theme.service';
import { IconComponent, IconName } from '../../../../shared/components/icon/icon.component';
import { GoogleSignInButtonComponent } from '../../components/google-sign-in-button/google-sign-in-button.component';
import { AuthService } from '../../services/auth.service';

interface FieldErrors {
  username?: string;
  password?: string;
}

interface HighlightItem {
  icon: IconName;
  title: string;
  desc: string;
}

@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [FormsModule, RouterLink, GoogleSignInButtonComponent, IconComponent],
  template: `
    <div class="auth-layout">
      <!-- Left Brand Panel (Desktop) -->
      <aside class="auth-brand-panel">
        <div class="auth-brand-mark">
          <span class="auth-brand-icon">
            <app-icon name="code" [size]="22" />
          </span>
          <span class="auth-brand-name">CodeRelay</span>
        </div>

        <div class="auth-brand-body">
          <div class="auth-brand-copy">
            <h2>
              Lập trình tiếp sức.
              <span>Cùng đội nhóm giải quyết bài toán theo từng lượt.</span>
            </h2>
            <p>
              Không gian làm việc thống nhất để tạo phòng, luyện tập và thi đấu lập trình thời gian thực cùng bạn bè.
            </p>
          </div>

          <ul class="auth-highlights">
            @for (item of highlights; track item.title) {
              <li class="auth-highlight-item">
                <span class="auth-highlight-icon">
                  <app-icon [name]="item.icon" [size]="20" />
                </span>
                <div>
                  <div class="auth-highlight-title">{{ item.title }}</div>
                  <div class="auth-highlight-desc">{{ item.desc }}</div>
                </div>
              </li>
            }
          </ul>
        </div>

        <div class="auth-brand-footer">
          CodeRelay — Code Together, Take Turns, Solve Together
        </div>
      </aside>

      <!-- Right Auth Column -->
      <main class="auth-main">
        <div class="auth-theme-toggle">
          <button
            type="button"
            class="lg-icon-btn lg-icon-btn--md"
            (click)="themeService.toggleTheme()"
            [attr.aria-label]="themeService.isDark() ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'"
          >
            <app-icon [name]="themeService.isDark() ? 'sun' : 'moon'" [size]="18" />
          </button>
        </div>

        <div class="auth-card-wrap">
          <div class="lg-ui-card lg-ui-card--window">
            <header class="auth-card-header">
              <div class="auth-brand-mark auth-brand-mobile">
                <span class="auth-brand-icon">
                  <app-icon name="code" [size]="22" />
                </span>
                <span class="auth-brand-name">CodeRelay</span>
              </div>
              <h1>Đăng nhập hệ thống</h1>
              <p>Truy cập không gian lập trình tiếp sức <strong>CodeRelay</strong></p>
            </header>

            <div class="auth-stack">
              <app-google-sign-in-button
                text="Đăng nhập với Google"
                [disabled]="loading()"
              />

              <div class="auth-divider"><span>hoặc dùng tài khoản</span></div>

              @if (registeredSuccess() && !errorMessage()) {
                <div class="lg-alert" data-tone="success" role="status" aria-live="polite">
                  <span class="lg-alert__icon">
                    <app-icon name="check_circle" [size]="16" />
                  </span>
                  <div class="lg-alert__body">
                    <span class="lg-alert__title">Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.</span>
                  </div>
                </div>
              }

              @if (errorMessage()) {
                <div class="lg-alert" data-tone="danger" role="alert" aria-live="polite">
                  <span class="lg-alert__icon">
                    <app-icon name="error" [size]="16" />
                  </span>
                  <div class="lg-alert__body">
                    <span class="lg-alert__title">Đăng nhập không thành công</span>
                    <span class="lg-alert__text">{{ errorMessage() }}</span>
                  </div>
                </div>
              }

              <form class="lg-form" (ngSubmit)="onSubmit()" novalidate>
                <div class="lg-field">
                  <label class="lg-field-label" for="signin-username">
                    Tên đăng nhập<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().username"
                    [class.lg-input-wrap--disabled]="loading()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="person" [size]="16" />
                    </span>
                    <input
                      id="signin-username"
                      name="username"
                      type="text"
                      class="lg-input lg-input--with-leading"
                      autocomplete="username"
                      spellcheck="false"
                      placeholder="Nhập tên đăng nhập…"
                      [ngModel]="username()"
                      (ngModelChange)="onUsernameChange($event)"
                      [disabled]="loading()"
                      [attr.aria-invalid]="fieldErrors().username ? 'true' : null"
                      required
                    />
                  </div>
                  @if (fieldErrors().username) {
                    <p class="lg-field-error" role="alert">
                      <app-icon name="error" [size]="14" />
                      <span>{{ fieldErrors().username }}</span>
                    </p>
                  }
                </div>

                <div class="lg-field">
                  <label class="lg-field-label" for="signin-password">
                    Mật khẩu<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().password"
                    [class.lg-input-wrap--disabled]="loading()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="lock" [size]="16" />
                    </span>
                    <input
                      id="signin-password"
                      name="password"
                      class="lg-input lg-input--with-leading lg-input--with-trailing"
                      [type]="showPassword() ? 'text' : 'password'"
                      autocomplete="current-password"
                      placeholder="Nhập mật khẩu…"
                      [ngModel]="password()"
                      (ngModelChange)="onPasswordChange($event)"
                      [disabled]="loading()"
                      [attr.aria-invalid]="fieldErrors().password ? 'true' : null"
                      required
                    />
                    <div class="lg-input-trailing">
                      <button
                        type="button"
                        class="lg-icon-btn lg-icon-btn--sm"
                        (click)="togglePassword()"
                        [disabled]="loading()"
                        [attr.aria-label]="showPassword() ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'"
                      >
                        <app-icon [name]="showPassword() ? 'visibility_off' : 'visibility'" [size]="16" />
                      </button>
                    </div>
                  </div>
                  @if (fieldErrors().password) {
                    <p class="lg-field-error" role="alert">
                      <app-icon name="error" [size]="14" />
                      <span>{{ fieldErrors().password }}</span>
                    </p>
                  }
                </div>

                <div style="padding-top: 0.25rem;">
                  <button
                    type="submit"
                    class="lg-btn lg-btn-accent lg-btn-lg lg-btn-block"
                    [disabled]="loading()"
                  >
                    @if (loading()) {
                      <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                      <span>Đang đăng nhập…</span>
                    } @else {
                      <span>Đăng nhập</span>
                    }
                  </button>
                </div>
              </form>

              <div class="auth-footer-link">
                Chưa có tài khoản?
                <a routerLink="/signup">Đăng ký ngay</a>
              </div>
            </div>
          </div>

          <footer class="auth-mobile-footer">CodeRelay — Lập trình tiếp sức</footer>
        </div>
      </main>
    </div>
  `,
})
export class SignInComponent {
  readonly themeService = inject(ThemeService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly highlights: HighlightItem[] = [
    {
      icon: 'bolt',
      title: 'Phiên tiếp sức thời gian thực',
      desc: 'Chuyển lượt mượt mà, đồng bộ trạng thái bài làm rõ ràng cho từng thành viên.',
    },
    {
      icon: 'users',
      title: 'Phối hợp đội nhóm hiệu quả',
      desc: 'Tổ chức phòng luyện tập và thi đấu, theo dõi đóng góp của từng người tham gia.',
    },
    {
      icon: 'shield',
      title: 'Bảo mật & xác thực linh hoạt',
      desc: 'Hỗ trợ tài khoản hệ thống xác thực email OTP và đăng nhập nhanh qua Google OAuth.',
    },
  ];

  readonly username = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly errorMessage = signal('');
  readonly fieldErrors = signal<FieldErrors>({});
  readonly loading = signal(false);
  readonly registeredSuccess = signal(false);

  private readonly returnUrl: string;

  constructor() {
    const state =
      typeof history !== 'undefined'
        ? (history.state as { registered?: boolean; prefillUsername?: string } | null)
        : null;

    if (state?.registered) {
      this.registeredSuccess.set(true);
    }
    if (state?.prefillUsername) {
      this.username.set(state.prefillUsername);
    }

    const queryReturnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.returnUrl =
      queryReturnUrl && queryReturnUrl.startsWith('/') ? queryReturnUrl : '/';
  }

  onUsernameChange(value: string): void {
    this.username.set(value);
    if (this.fieldErrors().username) {
      this.fieldErrors.update((e) => ({ ...e, username: undefined }));
    }
    if (this.errorMessage()) {
      this.errorMessage.set('');
    }
  }

  onPasswordChange(value: string): void {
    this.password.set(value);
    if (this.fieldErrors().password) {
      this.fieldErrors.update((e) => ({ ...e, password: undefined }));
    }
    if (this.errorMessage()) {
      this.errorMessage.set('');
    }
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  private validateForm(): boolean {
    const errors: FieldErrors = {};
    if (!this.username().trim()) {
      errors.username = 'Vui lòng nhập tên đăng nhập.';
    }
    if (!this.password()) {
      errors.password = 'Vui lòng nhập mật khẩu.';
    }
    this.fieldErrors.set(errors);
    return Object.keys(errors).length === 0;
  }

  async onSubmit(): Promise<void> {
    this.errorMessage.set('');
    if (!this.validateForm()) {
      return;
    }

    const trimmedUsername = this.username().trim();
    const pwd = this.password();

    this.loading.set(true);
    try {
      await this.authService.signin({ username: trimmedUsername, password: pwd });
      await this.router.navigateByUrl(this.returnUrl, { replaceUrl: true });
    } catch (err: unknown) {
      this.errorMessage.set(
        extractErrorMessage(err, 'Tên đăng nhập hoặc mật khẩu không chính xác.')
      );
    } finally {
      this.loading.set(false);
    }
  }
}
