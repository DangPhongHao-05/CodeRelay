import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { OAuth2RedirectComponent } from './features/auth/pages/oauth2-redirect/oauth2-redirect.component';
import { ProfileComponent } from './features/auth/pages/profile/profile.component';
import { SignInComponent } from './features/auth/pages/sign-in/sign-in.component';
import { SignUpComponent } from './features/auth/pages/sign-up/sign-up.component';
import { HomeComponent } from './features/home/home.component';

export const routes: Routes = [
  {
    path: 'signin',
    component: SignInComponent,
    canActivate: [guestGuard],
  },
  {
    path: 'signup',
    component: SignUpComponent,
    canActivate: [guestGuard],
  },
  {
    path: 'oauth2-signin-redirect',
    component: OAuth2RedirectComponent,
  },
  {
    path: '',
    pathMatch: 'full',
    component: HomeComponent,
    canActivate: [authGuard],
  },
  {
    path: 'rooms',
    loadComponent: () =>
      import('./features/rooms/pages/rooms-lobby/rooms-lobby.component').then(
        (m) => m.RoomsLobbyComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'rooms/:roomRef',
    loadComponent: () =>
      import('./features/rooms/pages/room-detail/room-detail.component').then(
        (m) => m.RoomDetailComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'profile',
    component: ProfileComponent,
    canActivate: [authGuard],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
