import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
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
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-layout">
      <aside class="auth-brand-panel">
        <div class="brand-mark">
          <span class="brand-badge">&lt;/&gt;</span>
          <span class="brand-name">CodeRelay</span>
        </div>

        <div class="brand-hero">
          <h2>
            Khởi tạo tài khoản mới.
            <span>Tham gia luyện tập và thi đấu lập trình cùng nhóm.</span>
          </h2>
          <p>
            Sau khi đăng ký, bạn có thể đăng nhập, xác thực email và bắt đầu các phiên lập trình tiếp sức ngay lập tức.
          </p>
        </div>

        <div class="brand-footer">CodeRelay – Code Together, Take Turns, Solve Together!</div>
      </aside>

      <main class="auth-main">
        <div class="auth-card">
          <header class="auth-header">
            <div class="brand-mark brand-mark-mobile">
              <span class="brand-badge">&lt;/&gt;</span>
              <span class="brand-name">CodeRelay</span>
            </div>
            <h1>Tạo tài khoản mới</h1>
            <p>Tham gia hệ thống lập trình tiếp sức <strong>CodeRelay</strong></p>
          </header>

          @if (generalError()) {
            <div class="alert alert-error" role="alert" aria-live="polite">
              <strong>Đăng ký không thành công</strong>
              <span>{{ generalError() }}</span>
            </div>
          }

          @if (isSuccess()) {
            <div class="alert alert-success" role="status" aria-live="polite">
              <span>Đăng ký tài khoản thành công! Đang chuyển đến trang đăng nhập…</span>
            </div>
          }

          <form class="auth-form" (ngSubmit)="onSubmit()" novalidate>
            <div class="field">
              <label for="signup-display-name">Họ và tên</label>
              <input
                id="signup-display-name"
                name="displayName"
                type="text"
                autocomplete="name"
                placeholder="Nguyễn Văn A"
                [ngModel]="displayName()"
                (ngModelChange)="onFieldChange('displayName', $event)"
                [disabled]="loading() || isSuccess()"
              />
              @if (fieldErrors().displayName) {
                <span class="field-error">{{ fieldErrors().displayName }}</span>
              }
            </div>

            <div class="field">
              <label for="signup-username">Tên đăng nhập <span class="req">*</span></label>
              <input
                id="signup-username"
                name="username"
                type="text"
                autocomplete="username"
                spellcheck="false"
                placeholder="Tối thiểu 3 ký tự…"
                [ngModel]="username()"
                (ngModelChange)="onFieldChange('username', $event)"
                [disabled]="loading() || isSuccess()"
                required
              />
              @if (fieldErrors().username) {
                <span class="field-error">{{ fieldErrors().username }}</span>
              }
            </div>

            <div class="field">
              <label for="signup-email">Email <span class="req">*</span></label>
              <input
                id="signup-email"
                name="email"
                type="email"
                autocomplete="email"
                spellcheck="false"
                inputmode="email"
                placeholder="name@example.com"
                [ngModel]="email()"
                (ngModelChange)="onFieldChange('email', $event)"
                [disabled]="loading() || isSuccess()"
                required
              />
              @if (fieldErrors().email) {
                <span class="field-error">{{ fieldErrors().email }}</span>
              }
            </div>

            <div class="field">
              <label for="signup-password">Mật khẩu <span class="req">*</span></label>
              <div class="input-group">
                <input
                  id="signup-password"
                  name="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Tối thiểu 6 ký tự…"
                  [ngModel]="password()"
                  (ngModelChange)="onFieldChange('password', $event)"
                  [disabled]="loading() || isSuccess()"
                  required
                />
                <button
                  type="button"
                  class="input-toggle"
                  (click)="showPassword.set(!showPassword())"
                  [disabled]="loading() || isSuccess()"
                >
                  {{ showPassword() ? 'Ẩn' : 'Hiện' }}
                </button>
              </div>
              @if (fieldErrors().password) {
                <span class="field-error">{{ fieldErrors().password }}</span>
              }
            </div>

            <div class="field">
              <label for="signup-confirm-password">Xác nhận mật khẩu <span class="req">*</span></label>
              <div class="input-group">
                <input
                  id="signup-confirm-password"
                  name="confirmPassword"
                  [type]="showConfirmPassword() ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="Nhập lại mật khẩu…"
                  [ngModel]="confirmPassword()"
                  (ngModelChange)="onFieldChange('confirmPassword', $event)"
                  [disabled]="loading() || isSuccess()"
                  required
                />
                <button
                  type="button"
                  class="input-toggle"
                  (click)="showConfirmPassword.set(!showConfirmPassword())"
                  [disabled]="loading() || isSuccess()"
                >
                  {{ showConfirmPassword() ? 'Ẩn' : 'Hiện' }}
                </button>
              </div>
              @if (fieldErrors().confirmPassword) {
                <span class="field-error">{{ fieldErrors().confirmPassword }}</span>
              }
            </div>

            <button
              type="submit"
              class="btn btn-primary btn-lg btn-block"
              [disabled]="loading() || isSuccess()"
            >
              @if (loading()) {
                <span class="spinner" aria-hidden="true"></span>
                <span>Đang tạo tài khoản…</span>
              } @else {
                <span>Đăng ký tài khoản</span>
              }
            </button>
          </form>

          <div class="auth-footer-link">
            Đã có tài khoản?
            <a routerLink="/signin">Đăng nhập ngay</a>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class SignUpComponent {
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
