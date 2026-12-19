import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { ThemeService } from '../../../../core/services/theme.service';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { AuthApiService } from '../../services/auth-api.service';

interface FieldErrors {
  displayName?: string;
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

@Component({
  selector: 'app-sign-up',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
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
              Khởi tạo tài khoản mới.
              <span>Tham gia luyện tập và thi đấu lập trình cùng nhóm.</span>
            </h2>
            <p>
              Sau khi đăng ký, bạn có thể đăng nhập, xác thực email và bắt đầu các phiên lập trình tiếp sức ngay lập tức.
            </p>
          </div>
        </div>

        <div class="auth-brand-footer">
          CodeRelay — Code Together, Take Turns, Solve Together
        </div>
      </aside>

      <!-- Right SignUp Column -->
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

        <div class="auth-card-wrap auth-card-wrap--wide">
          <div class="lg-ui-card lg-ui-card--window">
            <header class="auth-card-header">
              <div class="auth-brand-mark auth-brand-mobile">
                <span class="auth-brand-icon">
                  <app-icon name="code" [size]="22" />
                </span>
                <span class="auth-brand-name">CodeRelay</span>
              </div>
              <h1>Tạo tài khoản mới</h1>
              <p>Tham gia hệ thống lập trình tiếp sức <strong>CodeRelay</strong></p>
            </header>

            <div class="auth-stack" style="gap: 1rem;">
              @if (generalError()) {
                <div class="lg-alert" data-tone="danger" role="alert" aria-live="polite">
                  <span class="lg-alert__icon">
                    <app-icon name="error" [size]="16" />
                  </span>
                  <div class="lg-alert__body">
                    <span class="lg-alert__title">Đăng ký không thành công</span>
                    <span class="lg-alert__text">{{ generalError() }}</span>
                  </div>
                </div>
              }

              @if (isSuccess()) {
                <div class="lg-alert" data-tone="success" role="status" aria-live="polite">
                  <span class="lg-alert__icon">
                    <app-icon name="check_circle" [size]="16" />
                  </span>
                  <div class="lg-alert__body">
                    <span class="lg-alert__title">Đăng ký tài khoản thành công! Đang chuyển đến trang đăng nhập…</span>
                  </div>
                </div>
              }

              <form class="lg-form" (ngSubmit)="onSubmit()" novalidate>
                <div class="lg-field">
                  <label class="lg-field-label" for="signup-display-name">Họ và tên</label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().displayName"
                    [class.lg-input-wrap--disabled]="loading() || isSuccess()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="badge" [size]="16" />
                    </span>
                    <input
                      id="signup-display-name"
                      name="displayName"
                      type="text"
                      class="lg-input lg-input--with-leading"
                      autocomplete="name"
                      placeholder="Nguyễn Văn A"
                      [ngModel]="displayName()"
                      (ngModelChange)="onFieldChange('displayName', $event)"
                      [disabled]="loading() || isSuccess()"
                      [attr.aria-invalid]="fieldErrors().displayName ? 'true' : null"
                    />
                  </div>
                  @if (fieldErrors().displayName) {
                    <p class="lg-field-error" role="alert">
                      <app-icon name="error" [size]="14" />
                      <span>{{ fieldErrors().displayName }}</span>
                    </p>
                  }
                </div>

                <div class="lg-field">
                  <label class="lg-field-label" for="signup-username">
                    Tên đăng nhập<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().username"
                    [class.lg-input-wrap--disabled]="loading() || isSuccess()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="person" [size]="16" />
                    </span>
                    <input
                      id="signup-username"
                      name="username"
                      type="text"
                      class="lg-input lg-input--with-leading"
                      autocomplete="username"
                      spellcheck="false"
                      placeholder="Tối thiểu 3 ký tự…"
                      [ngModel]="username()"
                      (ngModelChange)="onFieldChange('username', $event)"
                      [disabled]="loading() || isSuccess()"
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
                  <label class="lg-field-label" for="signup-email">
                    Email<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().email"
                    [class.lg-input-wrap--disabled]="loading() || isSuccess()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="mail" [size]="16" />
                    </span>
                    <input
                      id="signup-email"
                      name="email"
                      type="email"
                      class="lg-input lg-input--with-leading"
                      autocomplete="email"
                      spellcheck="false"
                      inputmode="email"
                      placeholder="name@example.com"
                      [ngModel]="email()"
                      (ngModelChange)="onFieldChange('email', $event)"
                      [disabled]="loading() || isSuccess()"
                      [attr.aria-invalid]="fieldErrors().email ? 'true' : null"
                      required
                    />
                  </div>
                  @if (fieldErrors().email) {
                    <p class="lg-field-error" role="alert">
                      <app-icon name="error" [size]="14" />
                      <span>{{ fieldErrors().email }}</span>
                    </p>
                  }
                </div>

                <div class="lg-field">
                  <label class="lg-field-label" for="signup-password">
                    Mật khẩu<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().password"
                    [class.lg-input-wrap--disabled]="loading() || isSuccess()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="lock" [size]="16" />
                    </span>
                    <input
                      id="signup-password"
                      name="password"
                      class="lg-input lg-input--with-leading lg-input--with-trailing"
                      [type]="showPassword() ? 'text' : 'password'"
                      autocomplete="new-password"
                      placeholder="Tối thiểu 6 ký tự…"
                      [ngModel]="password()"
                      (ngModelChange)="onFieldChange('password', $event)"
                      [disabled]="loading() || isSuccess()"
                      [attr.aria-invalid]="fieldErrors().password ? 'true' : null"
                      required
                    />
                    <div class="lg-input-trailing">
                      <button
                        type="button"
                        class="lg-icon-btn lg-icon-btn--sm"
                        (click)="showPassword.set(!showPassword())"
                        [disabled]="loading() || isSuccess()"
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

                <div class="lg-field">
                  <label class="lg-field-label" for="signup-confirm-password">
                    Xác nhận mật khẩu<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div
                    class="lg-input-wrap"
                    [class.lg-input-wrap--error]="fieldErrors().confirmPassword"
                    [class.lg-input-wrap--disabled]="loading() || isSuccess()"
                  >
                    <span class="lg-input-icon">
                      <app-icon name="lock_reset" [size]="16" />
                    </span>
                    <input
                      id="signup-confirm-password"
                      name="confirmPassword"
                      class="lg-input lg-input--with-leading lg-input--with-trailing"
                      [type]="showConfirmPassword() ? 'text' : 'password'"
                      autocomplete="new-password"
                      placeholder="Nhập lại mật khẩu…"
                      [ngModel]="confirmPassword()"
                      (ngModelChange)="onFieldChange('confirmPassword', $event)"
                      [disabled]="loading() || isSuccess()"
                      [attr.aria-invalid]="fieldErrors().confirmPassword ? 'true' : null"
                      required
                    />
                    <div class="lg-input-trailing">
                      <button
                        type="button"
                        class="lg-icon-btn lg-icon-btn--sm"
                        (click)="showConfirmPassword.set(!showConfirmPassword())"
                        [disabled]="loading() || isSuccess()"
                        [attr.aria-label]="showConfirmPassword() ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'"
                      >
                        <app-icon [name]="showConfirmPassword() ? 'visibility_off' : 'visibility'" [size]="16" />
                      </button>
                    </div>
                  </div>
                  @if (fieldErrors().confirmPassword) {
                    <p class="lg-field-error" role="alert">
                      <app-icon name="error" [size]="14" />
                      <span>{{ fieldErrors().confirmPassword }}</span>
                    </p>
                  }
                </div>

                <div style="padding-top: 0.25rem;">
                  <button
                    type="submit"
                    class="lg-btn lg-btn-accent lg-btn-lg lg-btn-block"
                    [disabled]="loading() || isSuccess()"
                  >
                    @if (loading()) {
                      <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                      <span>Đang tạo tài khoản…</span>
                    } @else {
                      <span>Đăng ký tài khoản</span>
                    }
                  </button>
                </div>
              </form>

              <div class="auth-footer-link">
                Đã có tài khoản?
                <a routerLink="/signin">Đăng nhập ngay</a>
              </div>
            </div>
          </div>

          <footer class="auth-mobile-footer">CodeRelay — Lập trình tiếp sức</footer>
        </div>
      </main>
    </div>
  `,
})
export class SignUpComponent {
  readonly themeService = inject(ThemeService);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private redirectTimer: ReturnType<typeof setTimeout> | null = null;

  readonly displayName = signal('');
  readonly username = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly confirmPassword = signal('');
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly generalError = signal('');
  readonly fieldErrors = signal<FieldErrors>({});
  readonly loading = signal(false);
  readonly isSuccess = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.redirectTimer) {
        clearTimeout(this.redirectTimer);
      }
    });
  }

  onFieldChange(field: keyof FieldErrors, value: string): void {
    if (field === 'displayName') this.displayName.set(value);
    if (field === 'username') this.username.set(value);
    if (field === 'email') this.email.set(value);
    if (field === 'password') this.password.set(value);
    if (field === 'confirmPassword') this.confirmPassword.set(value);

    const currentErrors = this.fieldErrors();
    if (currentErrors[field]) {
      this.fieldErrors.set({ ...currentErrors, [field]: undefined });
    }
    if (this.generalError()) {
      this.generalError.set('');
    }
  }

  private validateForm(): boolean {
    const errors: FieldErrors = {};
    const trimmedDisplayName = this.displayName().trim();
    const trimmedUsername = this.username().trim();
    const trimmedEmail = this.email().trim();
    const pwd = this.password();
    const confirmPwd = this.confirmPassword();

    if (trimmedDisplayName && trimmedDisplayName.length < 2) {
      errors.displayName = 'Họ và tên cần có ít nhất 2 ký tự.';
    }

    if (!trimmedUsername) {
      errors.username = 'Vui lòng nhập tên đăng nhập.';
    } else if (trimmedUsername.length < 3) {
      errors.username = 'Tên đăng nhập phải có ít nhất 3 ký tự.';
    } else if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUsername)) {
      errors.username =
        'Tên đăng nhập chỉ chứa chữ cái, số, dấu gạch dưới, gạch ngang, dấu chấm.';
    }

    if (!trimmedEmail) {
      errors.email = 'Vui lòng nhập địa chỉ email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Địa chỉ email không đúng định dạng.';
    }

    if (!pwd) {
      errors.password = 'Vui lòng nhập mật khẩu.';
    } else if (pwd.length < 6) {
      errors.password = 'Mật khẩu phải có ít nhất 6 ký tự.';
    }

    if (!confirmPwd) {
      errors.confirmPassword = 'Vui lòng xác nhận mật khẩu.';
    } else if (pwd !== confirmPwd) {
      errors.confirmPassword = 'Mật khẩu xác nhận không trùng khớp.';
    }

    this.fieldErrors.set(errors);
    return Object.keys(errors).length === 0;
  }

  async onSubmit(): Promise<void> {
    this.generalError.set('');
    if (!this.validateForm()) {
      return;
    }

    this.loading.set(true);
    try {
      const trimmedUsername = this.username().trim();
      const trimmedEmail = this.email().trim();
      const trimmedDisplayName = this.displayName().trim();

      await this.authApi.signUp({
        username: trimmedUsername,
        email: trimmedEmail,
        password: this.password(),
        display_name: trimmedDisplayName || undefined,
      });

      this.isSuccess.set(true);
      this.redirectTimer = setTimeout(() => {
        void this.router.navigate(['/signin'], {
          replaceUrl: true,
          state: {
            registered: true,
            prefillUsername: trimmedUsername,
          },
        });
      }, 1200);
    } catch (err: unknown) {
      this.isSuccess.set(false);
      this.generalError.set(
        extractErrorMessage(
          err,
          'Đăng ký tài khoản thất bại. Vui lòng kiểm tra lại thông tin.'
        )
      );
    } finally {
      this.loading.set(false);
    }
  }
}
