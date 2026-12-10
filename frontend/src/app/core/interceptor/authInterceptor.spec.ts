import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { UserService } from '../services/user-service/user.service';
import { AuthInterceptor } from './authInterceptor';

describe('AuthInterceptor', () => {
  let currentUser: ReturnType<typeof signal<any>>;
  let userService: {
    currentUser: ReturnType<typeof signal<any>>;
    getlocalStorage: ReturnType<typeof vi.fn>;
    setlocalStorage: ReturnType<typeof vi.fn>;
  };
  let router: { url: string; navigateByUrl: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    currentUser = signal<any>({ id: 'user-1' });
    userService = {
      currentUser,
      getlocalStorage: vi.fn().mockReturnValue('jwt-token'),
      setlocalStorage: vi.fn(),
    };
    router = { url: '/profile', navigateByUrl: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: UserService, useValue: userService },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('adds the bearer token to outgoing requests', () => {
    let forwarded: HttpRequest<unknown> | undefined;
    const next: HttpHandlerFn = (request) => {
      forwarded = request;
      return of(new HttpResponse({ status: 200 }));
    };

    execute(next).subscribe();

    expect(forwarded?.headers.get('Authorization')).toBe('Bearer jwt-token');
  });

  it('clears the session and redirects after unauthorized responses', () => {
    const error = { status: 401 };

    execute(() => throwError(() => error)).subscribe({
      error: (received) => expect(received).toBe(error),
    });

    expect(userService.setlocalStorage).toHaveBeenCalledWith('token', null);
    expect(currentUser()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth/login');
  });

  it('does not redirect for home-page or non-authentication failures', () => {
    router.url = '/';
    execute(() => throwError(() => ({ status: 401 }))).subscribe({ error: () => undefined });
    execute(() => throwError(() => ({ status: 500 }))).subscribe({ error: () => undefined });

    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  function execute(next: HttpHandlerFn) {
    const request = new HttpRequest('GET', '/api/products');
    return TestBed.runInInjectionContext(() => AuthInterceptor(request, next));
  }
});
