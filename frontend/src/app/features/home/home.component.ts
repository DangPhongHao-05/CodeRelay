import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppShellComponent } from '../../shared/components/app-shell/app-shell.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { AuthService } from '../auth/services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, AppShellComponent, IconComponent],
  template: `
    <app-shell [breadcrumbs]="[{ label: 'Tổng quan' }]">
      @if (authService.isInitializing()) {
        <div class="lg-ui-card loading-card">
          <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
          <p class="ui-callout text-muted">Đang tải thông tin người dùng…</p>
        </div>
      } @else {
        <div class="lg-page-header">
          <div>
            <h1>Xin chào, {{ displayName() }}</h1>
            <p>
              Không gian làm việc <strong>CodeRelay</strong> của bạn đã sẵn sàng với tài khoản
              <code class="font-mono">&#64;{{ authService.user()?.username }}</code>.
            </p>
          </div>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <a routerLink="/rooms" class="lg-btn lg-btn-accent lg-btn-ui">
              <app-icon name="video" [size]="16" />
              <span>Phòng chơi &amp; Video</span>
            </a>
            <a routerLink="/profile" class="lg-btn lg-btn-secondary lg-btn-ui">
              <app-icon name="person" [size]="16" />
              <span>Hồ sơ cá nhân</span>
            </a>
          </div>
        </div>

        <section class="lg-kpi-grid" aria-label="Thông tin tài khoản">
          <div class="lg-ui-card lg-kpi-card">
            <div class="lg-kpi-card__label">
              <span>Tên đăng nhập</span>
              <app-icon name="person" [size]="16" />
            </div>
            <div class="lg-kpi-card__value font-mono truncate">
              &#64;{{ authService.user()?.username || 'user' }}
            </div>
          </div>

          <div class="lg-ui-card lg-kpi-card">
            <div class="lg-kpi-card__label">
              <span>Phương thức đăng nhập</span>
              <app-icon name="shield" [size]="16" />
            </div>
            <div class="lg-kpi-card__value">
              {{ providerLabel() }}
            </div>
          </div>

          <div class="lg-ui-card lg-kpi-card">
            <div class="lg-kpi-card__label">
              <span>Trạng thái Email</span>
              <app-icon name="mail" [size]="16" />
            </div>
            <div>
              @if (authService.user()?.email) {
                <span
                  class="lg-badge"
                  [attr.data-tone]="authService.user()?.email_verified ? 'success' : 'danger'"
                >
                  {{ authService.user()?.email_verified ? 'Đã xác thực' : 'Chưa xác thực' }}
                </span>
              } @else {
                <span class="lg-badge" data-dot="false">Chưa thiết lập</span>
              }
            </div>
          </div>

          <div class="lg-ui-card lg-kpi-card">
            <div class="lg-kpi-card__label">
              <span>Ngày tham gia</span>
              <app-icon name="calendar" [size]="16" />
            </div>
            <div class="lg-kpi-card__value tabular-nums">
              {{ formattedJoinDate() }}
            </div>
          </div>
        </section>

        <section class="lg-ui-card home-workspace-card">
          <div class="lg-ui-card__header" style="margin-bottom: 0;">
            <h2>Bắt đầu với CodeRelay</h2>
            <p>Quản lý định danh, bảo mật tài khoản và chuẩn bị cho các phiên lập trình tiếp sức.</p>
          </div>

          <div class="home-workspace-card__features">
            <div class="home-feature-item">
              <span class="home-feature-item__icon">
                <app-icon name="terminal" [size]="18" />
              </span>
              <div>
                <div class="home-feature-item__title">Lập trình theo lượt</div>
                <div class="home-feature-item__desc">
                  Cộng tác chặt chẽ với đồng đội qua từng lượt viết mã rõ ràng.
                </div>
              </div>
            </div>

            <div class="home-feature-item">
              <span class="home-feature-item__icon">
                <app-icon name="clock" [size]="18" />
              </span>
              <div>
                <div class="home-feature-item__title">Đồng bộ thời gian thực</div>
                <div class="home-feature-item__desc">
                  Theo dõi trạng thái phòng luyện tập và tiến độ giải bài tức thì.
                </div>
              </div>
            </div>

            <div class="home-feature-item">
              <span class="home-feature-item__icon">
                <app-icon name="shield" [size]="18" />
              </span>
              <div>
                <div class="home-feature-item__title">Bảo mật tài khoản</div>
                <div class="home-feature-item__desc">
                  Xác thực email qua mã OTP và cập nhật mật khẩu định kỳ.
                </div>
              </div>
            </div>
          </div>

          <div>
            <a routerLink="/profile" class="lg-btn lg-btn-secondary lg-btn-ui">
              <span>Quản lý hồ sơ &amp; bảo mật</span>
              <app-icon name="chevron_right" [size]="15" />
            </a>
          </div>
        </section>
      }
    </app-shell>
  `,
})
export class HomeComponent {
  readonly authService = inject(AuthService);

  readonly displayName = computed(
    () => this.authService.user()?.display_name || this.authService.user()?.username || 'bạn'
  );

  readonly providerLabel = computed(() => {
    const provider = this.authService.user()?.provider;
    if (provider === 'GOOGLE') return 'Google OAuth';
    if (provider === 'MEZON') return 'Mezon OAuth';
    return 'Hệ thống';
  });

  readonly formattedJoinDate = computed(() => {
    const iso = this.authService.user()?.joined_at;
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('vi-VN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  });
}
