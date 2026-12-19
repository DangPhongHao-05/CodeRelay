import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { AuthApiService } from '../../services/auth-api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-shell">
      <header class="topbar">
        <a routerLink="/" class="brand-mark">
          <span class="brand-badge">&lt;/&gt;</span>
          <span class="brand-name">CodeRelay</span>
        </a>
        <div class="topbar-actions">
          <a routerLink="/" class="btn btn-outlined btn-sm">Tổng quan</a>
        </div>
      </header>

      <main class="page-content">
        @if (authService.isInitializing()) {
          <div class="card text-center">
            <div class="spinner spinner-lg" aria-hidden="true"></div>
            <p class="muted">Đang tải thông tin người dùng…</p>
          </div>
        } @else {
          <div class="page-header">
            <div>
              <h1>Hồ sơ cá nhân</h1>
              <p class="muted">
                Xem và cập nhật thông tin định danh, xác thực email và bảo mật tài khoản
              </p>
            </div>
          </div>

          @if (toastMessage()) {
            <div
              class="alert"
              [class.alert-success]="toastType() === 'success'"
              [class.alert-error]="toastType() === 'error'"
              [class.alert-info]="toastType() === 'info'"
              role="status"
            >
              <span>{{ toastMessage() }}</span>
            </div>
          }

          <!-- User Overview Card -->
          <section class="card overview-card">
            <div class="avatar">
              @if (user()?.avatar_url) {
                <img [src]="user()!.avatar_url" [alt]="displayNameLabel()" />
              } @else {
                <span>{{ initials() }}</span>
              }
            </div>
            <div class="overview-info">
              <div class="overview-title-row">
                <h2>{{ displayNameLabel() }}</h2>
                <span class="badge badge-info">&#64;{{ user()?.username }}</span>
                <span class="badge badge-neutral">{{ providerLabel() }}</span>
              </div>
              <div class="overview-meta">
                <span>{{ user()?.email || 'Chưa thiết lập email' }}</span>
                @if (user()?.email) {
                  <span
                    class="badge"
                    [class.badge-success]="user()?.email_verified"
                    [class.badge-danger]="!user()?.email_verified"
                  >
                    {{ user()?.email_verified ? 'Đã xác thực' : 'Chưa xác thực' }}
                  </span>
                }
                <span class="muted">Tham gia: {{ formattedJoinDate() }}</span>
              </div>
            </div>
          </section>

          <div class="grid-2">
            <!-- Section 1: Basic Info -->
            <section class="card">
              <div class="card-header">
                <h3>Thông tin cơ bản</h3>
                <p class="muted">Thay đổi tên hiển thị và địa chỉ email</p>
              </div>

              <form class="auth-form" (ngSubmit)="onUpdateProfile()" novalidate>
                <div class="field">
                  <label>Tên đăng nhập (Username)</label>
                  <input type="text" [value]="user()?.username || ''" disabled />
                  <span class="field-hint">Tên đăng nhập là định danh cố định không thể thay đổi</span>
                </div>

                <div class="field">
                  <label for="profile-display-name">Tên hiển thị <span class="req">*</span></label>
                  <input
                    id="profile-display-name"
                    name="displayName"
                    type="text"
                    autocomplete="name"
                    placeholder="Nhập tên hiển thị…"
                    [ngModel]="displayName()"
                    (ngModelChange)="displayName.set($event)"
                    required
                  />
                </div>

                <div class="field">
                  <label for="profile-email">Địa chỉ Email</label>
                  <input
                    id="profile-email"
                    name="email"
                    type="email"
                    autocomplete="email"
                    spellcheck="false"
                    inputmode="email"
                    placeholder="user@example.com"
                    [disabled]="isOAuth()"
                    [ngModel]="email()"
                    (ngModelChange)="email.set($event)"
                  />
                  @if (isOAuth()) {
                    <span class="field-hint">
                      Tài khoản qua {{ user()?.provider }} không thể thay đổi email.
                    </span>
                  } @else if (email() !== user()?.email) {
                    <span class="field-hint">
                      Thay đổi email yêu cầu bạn xác thực lại địa chỉ mới này.
                    </span>
                  }
                </div>

                <div class="form-actions">
                  <button
                    type="submit"
                    class="btn btn-primary"
                    [disabled]="isUpdatingProfile()"
                  >
                    {{ isUpdatingProfile() ? 'Đang lưu…' : 'Lưu thay đổi' }}
                  </button>
                </div>
              </form>
            </section>

            <!-- Section 2: Email Verification -->
            <section class="card">
              <div class="card-header">
                <h3>Xác thực Email</h3>
                <p class="muted">Xác nhận quyền sở hữu email để nhận thông báo và bảo mật</p>
              </div>

              <div class="info-list">
                <div class="info-row">
                  <span class="muted">Email cần xác thực</span>
                  <strong>{{ user()?.email || 'Chưa có email' }}</strong>
                </div>
                <div class="info-row">
                  <span class="muted">Trạng thái</span>
                  <span
                    class="badge"
                    [class.badge-success]="user()?.email_verified"
                    [class.badge-danger]="!user()?.email_verified"
                  >
                    {{ user()?.email_verified ? 'Đã xác thực' : 'Chưa xác thực' }}
                  </span>
                </div>
              </div>

              @if (user()?.email_verified) {
                <div class="notice notice-success">
                  <strong>Email của bạn đã được xác thực an toàn</strong>
                  <p>
                    @if (isOAuth()) {
                      Địa chỉ email được liên kết và đồng bộ trực tiếp từ tài khoản {{ user()?.provider }}.
                    } @else {
                      Nếu bạn thay đổi địa chỉ email ở mục bên cạnh, hệ thống sẽ chuyển sang trạng thái chờ xác thực lại.
                    }
                  </p>
                </div>
              } @else if (isOAuth()) {
                <div class="notice">
                  <strong>Tài khoản liên kết {{ user()?.provider }}</strong>
                  <p>
                    Email được quản lý bởi {{ user()?.provider }} và không cần xác thực thủ công.
                  </p>
                </div>
              } @else {
                <div class="verify-actions">
                  <button
                    type="button"
                    class="btn btn-outlined btn-block"
                    [disabled]="isSendingCode() || countdown() > 0 || !user()?.email"
                    (click)="onSendVerificationCode()"
                  >
                    @if (isSendingCode()) {
                      Đang gửi mã…
                    } @else if (countdown() > 0) {
                      Gửi lại sau ({{ countdown() }}s)
                    } @else {
                      Gửi mã xác thực qua Email
                    }
                  </button>

                  @if (codeSent()) {
                    <form class="auth-form otp-form" (ngSubmit)="onVerifyCode()" novalidate>
                      <div class="field">
                        <label for="otp-code">Mã OTP 6 chữ số</label>
                        <input
                          id="otp-code"
                          name="otpCode"
                          type="text"
                          inputmode="numeric"
                          spellcheck="false"
                          maxlength="10"
                          placeholder="VD: 123456…"
                          [ngModel]="otpCode()"
                          (ngModelChange)="otpCode.set($event)"
                        />
                        <span class="field-hint">Mã xác thực có hiệu lực trong vòng 15 phút.</span>
                      </div>
                      <div class="form-actions">
                        <button
                          type="submit"
                          class="btn btn-primary"
                          [disabled]="isVerifyingCode() || !otpCode().trim()"
                        >
                          {{ isVerifyingCode() ? 'Đang xác nhận…' : 'Xác nhận mã' }}
                        </button>
                      </div>
                    </form>
                  }
                </div>
              }
            </section>
          </div>

          <!-- Section 3: Change Password -->
          <section class="card">
            <div class="card-header">
              <h3>Bảo mật & Mật khẩu</h3>
              <p class="muted">Thay đổi mật khẩu đăng nhập tài khoản</p>
            </div>

            @if (isOAuth()) {
              <div class="notice">
                <strong>Tài khoản liên kết bên ngoài ({{ user()?.provider }})</strong>
                <p>
                  Tài khoản này được xác thực trực tiếp qua dịch vụ {{ user()?.provider }}. Bạn không cần thiết lập mật khẩu riêng cho hệ thống CodeRelay.
                </p>
              </div>
            } @else {
              <form class="auth-form password-form" (ngSubmit)="onChangePassword()" novalidate>
                @if (passwordError()) {
                  <div class="alert alert-error" role="alert">{{ passwordError() }}</div>
                }

                <div class="field">
                  <label for="old-password">Mật khẩu hiện tại <span class="req">*</span></label>
                  <div class="input-group">
                    <input
                      id="old-password"
                      name="oldPassword"
                      [type]="showOldPassword() ? 'text' : 'password'"
                      autocomplete="current-password"
                      placeholder="Nhập mật khẩu cũ…"
                      [ngModel]="oldPassword()"
                      (ngModelChange)="oldPassword.set($event)"
                      required
                    />
                    <button
                      type="button"
                      class="input-toggle"
                      (click)="showOldPassword.set(!showOldPassword())"
                    >
                      {{ showOldPassword() ? 'Ẩn' : 'Hiện' }}
                    </button>
                  </div>
                </div>

                <div class="grid-2">
                  <div class="field">
                    <label for="new-password">Mật khẩu mới <span class="req">*</span></label>
                    <div class="input-group">
                      <input
                        id="new-password"
                        name="newPassword"
                        [type]="showNewPassword() ? 'text' : 'password'"
                        autocomplete="new-password"
                        placeholder="Ít nhất 6 ký tự…"
                        [ngModel]="newPassword()"
                        (ngModelChange)="newPassword.set($event)"
                        required
                      />
                      <button
                        type="button"
                        class="input-toggle"
                        (click)="showNewPassword.set(!showNewPassword())"
                      >
                        {{ showNewPassword() ? 'Ẩn' : 'Hiện' }}
                      </button>
                    </div>
                  </div>

                  <div class="field">
                    <label for="confirm-new-password">Xác nhận mật khẩu mới <span class="req">*</span></label>
                    <div class="input-group">
                      <input
                        id="confirm-new-password"
                        name="confirmPassword"
                        [type]="showConfirmPassword() ? 'text' : 'password'"
                        autocomplete="new-password"
                        placeholder="Nhập lại mật khẩu…"
                        [ngModel]="confirmPassword()"
                        (ngModelChange)="confirmPassword.set($event)"
                        required
                      />
                      <button
                        type="button"
                        class="input-toggle"
                        (click)="showConfirmPassword.set(!showConfirmPassword())"
                      >
                        {{ showConfirmPassword() ? 'Ẩn' : 'Hiện' }}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <button
                    type="submit"
                    class="btn btn-primary"
                    [disabled]="isChangingPassword()"
                  >
                    {{ isChangingPassword() ? 'Đang cập nhật…' : 'Đổi mật khẩu' }}
                  </button>
                </div>
              </form>
            }
          </section>
        }
      </main>
    </div>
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
