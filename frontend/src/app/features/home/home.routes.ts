import { Routes } from '@angular/router';
import { HeroComponent } from './pages/hero-page/hero-page';
import { ProfilePage } from './pages/profile-page/profile-page';
import { authGuard } from '../../core/guards/auth/auth-guard';
import { sellerGuard } from '../../core/guards/profile/seller-guard';
import { DashboardPage } from './pages/dashboard-page/dashboard-page';
import { ProductsPage } from './pages/products-page/products-page';
import { CartPage } from './pages/cart-page/cart-page';
import { clientGuard } from '../../core/guards/profile/client-guard';
import { OrderTrackingPage } from './pages/track-client-order-page/track-client-order-page';
import { OrderManagementPage } from './pages/manage-seller-order-page/manage-seller-order-page';

export const routes: Routes = [
  {
    path: '',
    component: HeroComponent,
  },
  {
    path: 'profile',
    title: 'profile',
    component: ProfilePage,
    canActivate: [authGuard],
  },
  {
    path: 'dashboard',
    title: 'dashboard',
    component: DashboardPage,
    canActivate: [authGuard, sellerGuard],
  },
  {
    path: 'products',
    title: 'products',
    component: ProductsPage,
  },
  {
    path: 'cart',
    title: 'my-cart',
    component: CartPage,
    canActivate: [authGuard, clientGuard],
  },
  {
    path: 'order-tracking',
    title: 'order-tracking',
    component: ProfilePage,
    canActivate: [authGuard, clientGuard],
    data: {
      activeTab: 'order-tracking',
    },
  },
  {
    path: 'order-tracking/:orderId',
    title: 'order-tracking',
    component: OrderTrackingPage,
    canActivate: [authGuard, clientGuard],
  },
  {
    path: 'order-management',
    title: 'order-management',
    component: ProfilePage,
    canActivate: [authGuard, sellerGuard],
    data: {
      activeTab: 'order-management',
    },
  },
  {
    path: 'order-management/:orderId',
    title: 'order-management',
    component: OrderManagementPage,
    canActivate: [authGuard, sellerGuard],
  },
];
