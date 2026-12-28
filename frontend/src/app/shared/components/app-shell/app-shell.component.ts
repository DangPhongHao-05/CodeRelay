import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';
import { AuthService } from '../../../features/auth/services/auth.service';
import { IconComponent } from '../icon/icon.component';

export interface BreadcrumbItem {
  label: string;
  link?: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    <div class="lg-app-shell">
      @if (mobileSidebarOpen()) {
        <div
          class="lg-app__scrim"
          (click)="closeMobileSidebar()"
          aria-hidden="true"
        ></div>
      }

      <aside
        aria-label="Thanh điều hướng chính"
        class="lg-sidebar"
        [class.lg-sidebar--open]="mobileSidebarOpen()"
        [class.lg-sidebar--collapsed]="desktopCollapsed()"
      >
        <div class="lg-sidebar__header">
          <a routerLink="/" class="lg-sidebar__brand" (click)="closeMobileSidebar()">
            <span class="lg-sidebar__brand-badge">
              <app-icon name="code" [size]="16" />
            </span>
            <span class="lg-sidebar__brand-name">CodeRelay</span>
          </a>

          <button
            type="button"
            class="lg-icon-btn lg-icon-btn--sm lg-sidebar__close-mobile"
            (click)="closeMobileSidebar()"
            aria-label="Đóng thanh điều hướng"
          >
            <app-icon name="close" [size]="16" />
          </button>
        </div>

        <div class="lg-sidebar__body">
          <nav class="lg-sidebar__nav">
            <a
              routerLink="/"
              routerLinkActive=""
              [routerLinkActiveOptions]="{ exact: true }"
              #homeRla="routerLinkActive"
              [attr.aria-current]="homeRla.isActive ? 'page' : null"
              class="lg-sidebar__item"
              (click)="closeMobileSidebar()"
            >
              <app-icon name="home" [size]="18" />
              <span class="truncate">Tổng quan</span>
            </a>

            <a
              routerLink="/rooms"
              routerLinkActive=""
              #roomsRla="routerLinkActive"
              [attr.aria-current]="roomsRla.isActive ? 'page' : null"
              class="lg-sidebar__item"
              (click)="closeMobileSidebar()"
            >
              <app-icon name="video" [size]="18" />
              <span class="truncate">Phòng chơi</span>
            </a>
          </nav>

          <div class="lg-sidebar__section-title">Tài khoản</div>
          <nav class="lg-sidebar__nav">
            <a
              routerLink="/profile"
              routerLinkActive=""
              #profileRla="routerLinkActive"
              [attr.aria-current]="profileRla.isActive ? 'page' : null"
              class="lg-sidebar__item"
              (click)="closeMobileSidebar()"
            >
              <app-icon name="person" [size]="18" />
              <span class="truncate">Hồ sơ cá nhân</span>
            </a>
          </nav>
        </div>

        <div class="lg-sidebar__footer">
          <button
            type="button"
            class="lg-sidebar__item"
            (click)="onSignOut()"
          >
            <app-icon name="logout" [size]="18" />
            <span class="truncate">Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div class="lg-app__content-col">
        <header
          class="lg-toolbar"
          [attr.data-scrolled]="scrolled() ? '' : null"
        >
          <div class="lg-toolbar__leading">
            <button
              type="button"
              class="lg-toolbar__btn"
              (click)="toggleSidebar()"
              [attr.aria-expanded]="sidebarExpanded()"
              aria-label="Bật hoặc tắt thanh điều hướng"
            >
              <app-icon name="menu" [size]="18" />
            </button>

            <nav aria-label="Vị trí hiện tại" class="lg-breadcrumbs">
              <a routerLink="/" class="lg-breadcrumb-link">CodeRelay</a>
              @for (item of breadcrumbs(); track item.label; let last = $last) {
                <app-icon name="chevron_right" [size]="13" class="lg-breadcrumb-sep" />
                @if (item.link && !last) {
                  <a [routerLink]="item.link" class="lg-breadcrumb-link">
                    {{ item.label }}
                  </a>
                } @else {
                  <span class="lg-breadcrumb-current">{{ item.label }}</span>
                }
              }
            </nav>
          </div>

          <div class="lg-toolbar__trailing">
            <button
              type="button"
              class="lg-toolbar__btn"
              (click)="themeService.toggleTheme()"
              [attr.aria-label]="themeService.isDark() ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'"
              [attr.title]="themeService.isDark() ? 'Giao diện sáng' : 'Giao diện tối'"
            >
              <app-icon [name]="themeService.isDark() ? 'sun' : 'moon'" [size]="18" />
            </button>

            <div class="lg-user-menu-wrap" #userMenuRef>
              <button
                type="button"
                class="lg-user-trigger"
                (click)="toggleUserMenu()"
                aria-haspopup="menu"
                [attr.aria-expanded]="userMenuOpen()"
                aria-label="Mở menu tài khoản người dùng"
              >
                <span class="lg-avatar lg-avatar--sm">
                  @if (user()?.avatar_url) {
                    <img [src]="user()!.avatar_url" [alt]="displayName()" />
                  } @else {
                    {{ initials() }}
                  }
                </span>
                <span class="lg-user-trigger__name">{{ displayName() }}</span>
                <span class="lg-user-trigger__chevron">
                  <app-icon name="expand_more" [size]="14" />
                </span>
              </button>

              @if (userMenuOpen()) {
                <div role="menu" aria-label="Tài khoản người dùng" class="lg-menu">
                  <div class="lg-menu__user">
                    <span class="lg-avatar lg-avatar--lg">
                      @if (user()?.avatar_url) {
                        <img [src]="user()!.avatar_url" [alt]="displayName()" />
                      } @else {
                        {{ initials() }}
                      }
                    </span>
                    <div class="lg-menu__user-meta">
                      <div class="lg-menu__user-name truncate">{{ displayName() }}</div>
                      <div class="lg-menu__user-sub truncate">
                        {{ userSubtitle() }}
                      </div>
                      <div style="margin-top: 0.25rem;">
                        <span class="lg-badge">{{ providerLabel() }}</span>
                      </div>
                    </div>
                  </div>

                  <a
                    routerLink="/profile"
                    role="menuitem"
                    class="lg-menu__item"
                    (click)="userMenuOpen.set(false)"
                  >
                    <app-icon name="person" [size]="16" />
                    <span>Hồ sơ cá nhân</span>
                  </a>

                  <div class="lg-menu__sep" role="separator"></div>

                  <button
                    type="button"
                    role="menuitem"
                    data-destructive=""
                    class="lg-menu__item"
                    (click)="onSignOut()"
                  >
                    <app-icon name="logout" [size]="16" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              }
            </div>
          </div>
        </header>

        <main class="lg-main">
          <div class="lg-main__inner" [class.lg-main__inner--narrow]="narrow()">
            <ng-content />
          </div>
        </main>
      </div>

      <nav class="lg-tabbar" aria-label="Điều hướng nhanh">
        <a
          routerLink="/"
          routerLinkActive=""
          [routerLinkActiveOptions]="{ exact: true }"
          #homeTabRla="routerLinkActive"
          [attr.aria-current]="homeTabRla.isActive ? 'page' : null"
          class="lg-tabbar__tab"
        >
          <app-icon name="home" [size]="20" />
          <span>Tổng quan</span>
        </a>

        <a
          routerLink="/rooms"
          routerLinkActive=""
          #roomsTabRla="routerLinkActive"
          [attr.aria-current]="roomsTabRla.isActive ? 'page' : null"
          class="lg-tabbar__tab"
        >
          <app-icon name="video" [size]="20" />
          <span>Phòng chơi</span>
        </a>

        <a
          routerLink="/profile"
          routerLinkActive=""
          #profileTabRla="routerLinkActive"
          [attr.aria-current]="profileTabRla.isActive ? 'page' : null"
          class="lg-tabbar__tab"
        >
          <app-icon name="person" [size]="20" />
          <span>Hồ sơ</span>
        </a>

        <button
          type="button"
          class="lg-tabbar__tab"
          (click)="mobileSidebarOpen.set(true)"
          aria-label="Mở menu"
        >
          <app-icon name="menu" [size]="20" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  `,
})
export class AppShellComponent {
  readonly authService = inject(AuthService);
  readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly breadcrumbs = input<BreadcrumbItem[]>([]);
  readonly narrow = input<boolean>(false);

  private readonly userMenuRef = viewChild<ElementRef<HTMLElement>>('userMenuRef');

  readonly user = this.authService.user;
  readonly mobileSidebarOpen = signal(false);
  readonly desktopCollapsed = signal(false);
  readonly userMenuOpen = signal(false);
  readonly scrolled = signal(false);

  readonly sidebarExpanded = computed(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024
      ? !this.desktopCollapsed()
      : this.mobileSidebarOpen()
  );

  readonly displayName = computed(
    () => this.user()?.display_name || this.user()?.username || 'Người dùng'
  );

  readonly initials = computed(() => {
    const name = this.displayName().trim();
    return name ? name.charAt(0).toUpperCase() : 'U';
  });

  readonly providerLabel = computed(() => {
    const provider = this.user()?.provider;
    if (provider === 'GOOGLE') return 'Google OAuth';
    if (provider === 'MEZON') return 'Mezon OAuth';
    return 'Tài khoản hệ thống';
  });

  readonly userSubtitle = computed(() => {
    const current = this.user();
    return current?.email || `@${current?.username || 'user'}`;
  });

  constructor() {
    if (typeof window !== 'undefined') {
      const onScroll = () => this.scrolled.set(window.scrollY > 4);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      this.destroyRef.onDestroy(() => window.removeEventListener('scroll', onScroll));
    }
  }

  @HostListener('document:mousedown', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const menuEl = this.userMenuRef()?.nativeElement;
    if (this.userMenuOpen() && menuEl && !menuEl.contains(event.target as Node)) {
      this.userMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.userMenuOpen()) {
      this.userMenuOpen.set(false);
    }
    if (this.mobileSidebarOpen()) {
      this.mobileSidebarOpen.set(false);
    }
  }

  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      this.desktopCollapsed.update((v) => !v);
    } else {
      this.mobileSidebarOpen.update((v) => !v);
    }
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((v) => !v);
  }

  async onSignOut(): Promise<void> {
    this.userMenuOpen.set(false);
    this.mobileSidebarOpen.set(false);
    await this.authService.signout();
    await this.router.navigateByUrl('/signin', { replaceUrl: true });
  }
}
