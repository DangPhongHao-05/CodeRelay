import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { AppShellComponent } from '../../../../shared/components/app-shell/app-shell.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { AuthApiService } from '../../services/auth-api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, RouterLink, AppShellComponent, IconComponent],
  template: `
    <app-shell
      [breadcrumbs]="[{ label: 'Tổng quan', link: '/' }, { label: 'Hồ sơ cá nhân' }]"
      [narrow]="true"
    >
      @if (toastMessage()) {
        <div
          class="lg-toast"
          [attr.data-tone]="toastType() === 'error' ? 'danger' : toastType()"
          role="status"
          aria-live="polite"
        >
          <span class="lg-toast__icon">
            <app-icon
              [name]="
                toastType() === 'error'
                  ? 'error'
                  : toastType() === 'info'
                  ? 'info'
                  : 'check_circle'
              "
              [size]="18"
            />
          </span>
          <span>{{ toastMessage() }}</span>
          <button
            type="button"
            class="lg-icon-btn lg-icon-btn--sm"
            (click)="toastMessage.set(null)"
            aria-label="Đóng thông báo"
          >
            <app-icon name="close" [size]="14" />
          </button>
        </div>
      }

      @if (authService.isInitializing()) {
        <div class="lg-ui-card loading-card">
          <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
          <p class="ui-callout text-muted">Đang tải thông tin người dùng…</p>
        </div>
      } @else {
        <div class="lg-page-header">
          <div>
            <h1>Hồ sơ cá nhân</h1>
            <p>Xem và cập nhật thông tin định danh, xác thực email và bảo mật tài khoản</p>
          </div>
          <a routerLink="/" class="lg-btn lg-btn-secondary lg-btn-sm">
            <app-icon name="arrow_back" [size]="14" />
            <span>Tổng quan</span>
          </a>
        </div>

        <!-- User Overview Card -->
        <section class="lg-ui-card profile-overview">
          <div class="lg-avatar lg-avatar--xl">
            @if (user()?.avatar_url) {
              <img [src]="user()!.avatar_url" [alt]="displayNameLabel()" />
            } @else {
              <span>{{ initials() }}</span>
            }
          </div>

          <div class="profile-overview__info">
            <div class="profile-overview__title-row">
              <h2>{{ displayNameLabel() }}</h2>
              <span class="lg-badge lg-badge--mono" data-tone="info" data-dot="false">
                &#64;{{ user()?.username }}
              </span>
              <span class="lg-badge" data-dot="false">{{ providerLabel() }}</span>
            </div>

            <div class="profile-overview__meta">
              <span class="meta-item">
                <app-icon name="mail" [size]="15" class="text-subtle" />
                <span>{{ user()?.email || 'Chưa thiết lập email' }}</span>
              </span>

              @if (user()?.email) {
                <span
                  class="lg-badge"
                  [attr.data-tone]="user()?.email_verified ? 'success' : 'danger'"
                >
                  {{ user()?.email_verified ? 'Đã xác thực' : 'Chưa xác thực' }}
                </span>
              }

              <span class="meta-item tabular-nums">
                <app-icon name="calendar" [size]="15" class="text-subtle" />
                <span>Tham gia: {{ formattedJoinDate() }}</span>
              </span>
            </div>
          </div>
        </section>

        <div class="lg-grid-2">
          <!-- Section 1: Basic Info -->
          <section class="lg-ui-card">
            <div class="lg-ui-card__header">
              <h3>Thông tin cơ bản</h3>
              <p>Thay đổi tên hiển thị và địa chỉ email</p>
            </div>

            <form class="lg-form" (ngSubmit)="onUpdateProfile()" novalidate>
              <div class="lg-field">
                <label class="lg-field-label" for="profile-username">Tên đăng nhập (Username)</label>
                <div class="lg-input-wrap lg-input-wrap--disabled">
                  <span class="lg-input-icon">
                    <app-icon name="person" [size]="16" />
                  </span>
                  <input
                    id="profile-username"
                    type="text"
                    class="lg-input lg-input--with-leading"
                    [value]="user()?.username || ''"
                    disabled
                  />
                </div>
                <p class="lg-field-hint">Tên đăng nhập là định danh cố định không thể thay đổi</p>
              </div>

              <div class="lg-field">
                <label class="lg-field-label" for="profile-display-name">
                  Tên hiển thị<span class="lg-req" aria-hidden="true">*</span>
                </label>
                <div class="lg-input-wrap">
                  <span class="lg-input-icon">
                    <app-icon name="badge" [size]="16" />
                  </span>
                  <input
                    id="profile-display-name"
                    name="displayName"
                    type="text"
                    class="lg-input lg-input--with-leading"
                    autocomplete="name"
                    placeholder="Nhập tên hiển thị…"
                    [ngModel]="displayName()"
                    (ngModelChange)="displayName.set($event)"
                    required
                  />
                </div>
              </div>

              <div class="lg-field">
                <label class="lg-field-label" for="profile-email">Địa chỉ Email</label>
                <div class="lg-input-wrap" [class.lg-input-wrap--disabled]="isOAuth()">
                  <span class="lg-input-icon">
                    <app-icon name="mail" [size]="16" />
                  </span>
                  <input
                    id="profile-email"
                    name="email"
                    type="email"
                    class="lg-input lg-input--with-leading"
                    autocomplete="email"
                    spellcheck="false"
                    inputmode="email"
                    placeholder="user@example.com"
                    [disabled]="isOAuth()"
                    [ngModel]="email()"
                    (ngModelChange)="email.set($event)"
                  />
                </div>
                @if (isOAuth()) {
                  <p class="lg-field-hint">
                    Tài khoản qua {{ user()?.provider }} không thể thay đổi email.
                  </p>
                } @else if (email() !== user()?.email) {
                  <p class="lg-field-hint">
                    Thay đổi email yêu cầu bạn xác thực lại địa chỉ mới này.
                  </p>
                }
              </div>

              <div class="form-actions">
                <button
                  type="submit"
                  class="lg-btn lg-btn-accent lg-btn-ui"
                  [disabled]="isUpdatingProfile()"
                >
                  @if (isUpdatingProfile()) {
                    <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                    <span>Đang lưu…</span>
                  } @else {
                    <span>Lưu thay đổi</span>
                  }
                </button>
              </div>
            </form>
          </section>

          <!-- Section 2: Email Verification -->
          <section class="lg-ui-card">
            <div class="lg-ui-card__header">
              <h3>Xác thực Email</h3>
              <p>Xác nhận quyền sở hữu email để nhận thông báo và bảo mật</p>
            </div>

            <div class="lg-ui-well info-well-list">
              <div class="info-well-row">
                <span class="text-muted">Email cần xác thực</span>
                <strong>{{ user()?.email || 'Chưa có email' }}</strong>
              </div>
              <div class="info-well-row">
                <span class="text-muted">Trạng thái</span>
                <span
                  class="lg-badge"
                  [attr.data-tone]="user()?.email_verified ? 'success' : 'danger'"
                >
                  {{ user()?.email_verified ? 'Đã xác thực' : 'Chưa xác thực' }}
                </span>
              </div>
            </div>

            @if (user()?.email_verified) {
              <div class="lg-notice lg-notice--success">
                <div class="lg-notice__head">
                  <app-icon name="check_circle" [size]="18" />
                  <span>Email của bạn đã được xác thực an toàn</span>
                </div>
                <p>
                  @if (isOAuth()) {
                    Địa chỉ email được liên kết và đồng bộ trực tiếp từ tài khoản {{ user()?.provider }}.
                  } @else {
                    Nếu bạn thay đổi địa chỉ email ở mục bên cạnh, hệ thống sẽ chuyển sang trạng thái chờ xác thực lại.
                  }
                </p>
              </div>
            } @else if (isOAuth()) {
              <div class="lg-notice">
                <div class="lg-notice__head">
                  <app-icon name="info" [size]="18" class="text-accent" />
                  <span>Tài khoản liên kết {{ user()?.provider }}</span>
                </div>
                <p>
                  Email được quản lý bởi {{ user()?.provider }} và không cần xác thực thủ công.
                </p>
              </div>
            } @else {
              <div>
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-md lg-btn-block"
                  [disabled]="isSendingCode() || countdown() > 0 || !user()?.email"
                  (click)="onSendVerificationCode()"
                >
                  @if (isSendingCode()) {
                    <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                    <span>Đang gửi mã…</span>
                  } @else if (countdown() > 0) {
                    <span>Gửi lại sau ({{ countdown() }}s)</span>
                  } @else {
                    <app-icon name="send" [size]="16" />
                    <span>Gửi mã xác thực qua Email</span>
                  }
                </button>

                @if (codeSent()) {
                  <form class="lg-form otp-form" (ngSubmit)="onVerifyCode()" novalidate>
                    <div class="lg-field">
                      <label class="lg-field-label" for="otp-code">Mã OTP 6 chữ số</label>
                      <div class="lg-input-wrap">
                        <span class="lg-input-icon">
                          <app-icon name="pin" [size]="16" />
                        </span>
                        <input
                          id="otp-code"
                          name="otpCode"
                          type="text"
                          class="lg-input lg-input--with-leading font-mono"
                          inputmode="numeric"
                          spellcheck="false"
                          maxlength="10"
                          placeholder="VD: 123456…"
                          [ngModel]="otpCode()"
                          (ngModelChange)="otpCode.set($event)"
                        />
                      </div>
                      <p class="lg-field-hint">Mã xác thực có hiệu lực trong vòng 15 phút.</p>
                    </div>
                    <div class="form-actions">
                      <button
                        type="submit"
                        class="lg-btn lg-btn-accent lg-btn-ui"
                        [disabled]="isVerifyingCode() || !otpCode().trim()"
                      >
                        @if (isVerifyingCode()) {
                          <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                          <span>Đang xác nhận…</span>
                        } @else {
                          <span>Xác nhận mã</span>
                        }
                      </button>
                    </div>
                  </form>
                }
              </div>
            }
          </section>
        </div>

        <!-- Section 3: Security & Password -->
        <section class="lg-ui-card">
          <div class="lg-ui-card__header">
            <h3>Bảo mật &amp; Mật khẩu</h3>
            <p>Thay đổi mật khẩu đăng nhập tài khoản</p>
          </div>

          @if (isOAuth()) {
            <div class="lg-notice">
              <div class="lg-notice__head">
                <app-icon name="info" [size]="18" class="text-accent" />
                <span>Tài khoản liên kết bên ngoài ({{ user()?.provider }})</span>
              </div>
              <p>
                Tài khoản này được xác thực trực tiếp qua dịch vụ {{ user()?.provider }}. Bạn không cần thiết lập mật khẩu riêng cho hệ thống CodeRelay.
              </p>
            </div>
          } @else {
            <form class="lg-form password-form" (ngSubmit)="onChangePassword()" novalidate>
              @if (passwordError()) {
                <div class="lg-alert" data-tone="danger" role="alert">
                  <span class="lg-alert__icon">
                    <app-icon name="error" [size]="16" />
                  </span>
                  <div class="lg-alert__body">{{ passwordError() }}</div>
                </div>
              }

              <div class="lg-field">
                <label class="lg-field-label" for="old-password">
                  Mật khẩu hiện tại<span class="lg-req" aria-hidden="true">*</span>
                </label>
                <div class="lg-input-wrap">
                  <span class="lg-input-icon">
                    <app-icon name="lock" [size]="16" />
                  </span>
                  <input
                    id="old-password"
                    name="oldPassword"
                    class="lg-input lg-input--with-leading lg-input--with-trailing"
                    [type]="showOldPassword() ? 'text' : 'password'"
                    autocomplete="current-password"
                    placeholder="Nhập mật khẩu cũ…"
                    [ngModel]="oldPassword()"
                    (ngModelChange)="oldPassword.set($event)"
                    required
                  />
                  <div class="lg-input-trailing">
                    <button
                      type="button"
                      class="lg-icon-btn lg-icon-btn--sm"
                      (click)="showOldPassword.set(!showOldPassword())"
                      [attr.aria-label]="showOldPassword() ? 'Ẩn mật khẩu cũ' : 'Hiển thị mật khẩu cũ'"
                    >
                      <app-icon [name]="showOldPassword() ? 'visibility_off' : 'visibility'" [size]="16" />
                    </button>
                  </div>
                </div>
              </div>

              <div class="lg-grid-2">
                <div class="lg-field">
                  <label class="lg-field-label" for="new-password">
                    Mật khẩu mới<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div class="lg-input-wrap">
                    <span class="lg-input-icon">
                      <app-icon name="lock_reset" [size]="16" />
                    </span>
                    <input
                      id="new-password"
                      name="newPassword"
                      class="lg-input lg-input--with-leading lg-input--with-trailing"
                      [type]="showNewPassword() ? 'text' : 'password'"
                      autocomplete="new-password"
                      placeholder="Ít nhất 6 ký tự…"
                      [ngModel]="newPassword()"
                      (ngModelChange)="newPassword.set($event)"
                      required
                    />
                    <div class="lg-input-trailing">
                      <button
                        type="button"
                        class="lg-icon-btn lg-icon-btn--sm"
                        (click)="showNewPassword.set(!showNewPassword())"
                        [attr.aria-label]="showNewPassword() ? 'Ẩn mật khẩu mới' : 'Hiển thị mật khẩu mới'"
                      >
                        <app-icon [name]="showNewPassword() ? 'visibility_off' : 'visibility'" [size]="16" />
                      </button>
                    </div>
                  </div>
                </div>

                <div class="lg-field">
                  <label class="lg-field-label" for="confirm-new-password">
                    Xác nhận mật khẩu mới<span class="lg-req" aria-hidden="true">*</span>
                  </label>
                  <div class="lg-input-wrap">
                    <span class="lg-input-icon">
                      <app-icon name="lock_reset" [size]="16" />
                    </span>
                    <input
                      id="confirm-new-password"
                      name="confirmPassword"
                      class="lg-input lg-input--with-leading lg-input--with-trailing"
                      [type]="showConfirmPassword() ? 'text' : 'password'"
                      autocomplete="new-password"
                      placeholder="Nhập lại mật khẩu…"
                      [ngModel]="confirmPassword()"
                      (ngModelChange)="confirmPassword.set($event)"
                      required
                    />
                    <div class="lg-input-trailing">
                      <button
                        type="button"
                        class="lg-icon-btn lg-icon-btn--sm"
                        (click)="showConfirmPassword.set(!showConfirmPassword())"
                        [attr.aria-label]="showConfirmPassword() ? 'Ẩn mật khẩu xác nhận' : 'Hiển thị mật khẩu xác nhận'"
                      >
                        <app-icon [name]="showConfirmPassword() ? 'visibility_off' : 'visibility'" [size]="16" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div style="padding-top: 0.25rem;">
                <button
                  type="submit"
                  class="lg-btn lg-btn-primary lg-btn-ui"
                  [disabled]="isChangingPassword()"
                >
                  @if (isChangingPassword()) {
                    <span class="lg-spinner lg-spinner--sm" aria-hidden="true"></span>
                    <span>Đang cập nhật…</span>
                  } @else {
                    <span>Đổi mật khẩu</span>
                  }
                </button>
              </div>
            </form>
          }
        </section>
      }
    </app-shell>
  `,
})
export class ProfileComponent {
  readonly authService = inject(AuthService);
  private readonly authApi = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly user = this.authService.user;
  readonly isOAuth = computed(() => {
    const provider = this.user()?.provider;
    return Boolean(provider && provider !== 'INTERNAL');
  });
  readonly displayNameLabel = computed(
    () => this.user()?.display_name || this.user()?.username || 'Người dùng'
  );
  readonly initials = computed(() => {
    const name = this.displayNameLabel().trim();
    return name ? name.charAt(0).toUpperCase() : 'U';
  });
  readonly providerLabel = computed(() => {
    const provider = this.user()?.provider;
    if (provider === 'GOOGLE') return 'Google OAuth';
    if (provider === 'MEZON') return 'Mezon OAuth';
    return 'Tài khoản hệ thống';
  });
  readonly formattedJoinDate = computed(() => {
    const iso = this.user()?.joined_at;
    if (!iso) return 'Không xác định';
    try {
      return new Date(iso).toLocaleDateString('vi-VN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  });

  // Basic info form
  readonly displayName = signal('');
  readonly email = signal('');
  readonly isUpdatingProfile = signal(false);

  // Email verification OTP
  readonly otpCode = signal('');
  readonly isSendingCode = signal(false);
  readonly isVerifyingCode = signal(false);
  readonly countdown = signal(0);
  readonly codeSent = signal(false);

  // Change password form
  readonly oldPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly showOldPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly isChangingPassword = signal(false);
  readonly passwordError = signal<string | null>(null);

  // Toast feedback
  readonly toastMessage = signal<string | null>(null);
  readonly toastType = signal<'success' | 'error' | 'info'>('success');

  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const current = this.user();
      this.displayName.set(current?.display_name || '');
      this.email.set(current?.email || '');
    });

    this.destroyRef.onDestroy(() => {
      if (this.countdownTimer) clearInterval(this.countdownTimer);
      if (this.toastTimer) clearTimeout(this.toastTimer);
    });
  }

  private showToast(message: string, type: 'success' | 'error' | 'info' = 'success'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMessage.set(null);
    }, 4000);
  }

  private startCountdown(): void {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.countdown.set(60);
    this.countdownTimer = setInterval(() => {
      const next = this.countdown() - 1;
      if (next <= 0) {
        this.countdown.set(0);
        if (this.countdownTimer) {
          clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
      } else {
        this.countdown.set(next);
      }
    }, 1000);
  }

  async onUpdateProfile(): Promise<void> {
    const trimmedName = this.displayName().trim();
    if (!trimmedName) {
      this.showToast('Tên hiển thị không được để trống', 'error');
      return;
    }

    this.isUpdatingProfile.set(true);
    try {
      const res = await this.authApi.updateProfile({
        display_name: trimmedName,
        email: this.isOAuth() ? undefined : this.email().trim() || undefined,
      });

      if (res.data) {
        this.authService.updateUser(res.data);
        this.showToast('Cập nhật thông tin tài khoản thành công!');
      }
    } catch (err: unknown) {
      this.showToast(
        extractErrorMessage(err, 'Không thể cập nhật thông tin tài khoản'),
        'error'
      );
    } finally {
      this.isUpdatingProfile.set(false);
    }
  }

  async onSendVerificationCode(): Promise<void> {
    if (this.isOAuth()) {
      this.showToast('Tài khoản liên kết không hỗ trợ gửi mã xác thực', 'info');
      return;
    }

    const trimmedEmail = this.email().trim();
    if (!trimmedEmail) {
      this.showToast('Vui lòng cung cấp email trước khi xác thực', 'error');
      return;
    }

    this.isSendingCode.set(true);
    try {
      await this.authApi.sendEmailVerification({ email: trimmedEmail });
      this.codeSent.set(true);
      this.startCountdown();
      this.showToast('Mã xác thực đã được gửi! Vui lòng kiểm tra email của bạn.');
    } catch (err: unknown) {
      this.showToast(extractErrorMessage(err, 'Không thể gửi mã xác thực'), 'error');
    } finally {
      this.isSendingCode.set(false);
    }
  }

  async onVerifyCode(): Promise<void> {
    const code = this.otpCode().trim();
    if (!code) {
      this.showToast('Vui lòng nhập mã xác thực OTP', 'error');
      return;
    }

    this.isVerifyingCode.set(true);
    try {
      const res = await this.authApi.verifyEmail({ code });
      if (res.data) {
        this.authService.updateUser(res.data);
        this.showToast('Xác thực email thành công!');
        this.codeSent.set(false);
        this.otpCode.set('');
      }
    } catch (err: unknown) {
      this.showToast(
        extractErrorMessage(err, 'Mã xác thực không hợp lệ hoặc đã hết hạn'),
        'error'
      );
    } finally {
      this.isVerifyingCode.set(false);
    }
  }

  async onChangePassword(): Promise<void> {
    this.passwordError.set(null);

    if (this.newPassword().length < 6) {
      this.passwordError.set('Mật khẩu mới phải có tối thiểu 6 ký tự');
      return;
    }

    if (this.newPassword() !== this.confirmPassword()) {
      this.passwordError.set('Mật khẩu xác nhận không khớp với mật khẩu mới');
      return;
    }

    this.isChangingPassword.set(true);
    try {
      await this.authApi.changePassword({
        old_password: this.oldPassword(),
        new_password: this.newPassword(),
      });
      this.oldPassword.set('');
      this.newPassword.set('');
      this.confirmPassword.set('');
      this.showToast('Đổi mật khẩu thành công!');
    } catch (err: unknown) {
      this.passwordError.set(extractErrorMessage(err, 'Không thể đổi mật khẩu'));
    } finally {
      this.isChangingPassword.set(false);
    }
  }
}
