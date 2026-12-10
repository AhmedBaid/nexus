import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastComponent } from './toast-component';
import { ToastService } from '../../services/toast-service/toast.service';

describe('ToastComponent', () => {
  let component: ToastComponent;
  let fixture: ComponentFixture<ToastComponent>;
  let toastService: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ToastComponent);
    component = fixture.componentInstance;
    toastService = TestBed.inject(ToastService);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders each toast type with its matching style and icon', () => {
    toastService.toasts.set([
      { id: 1, message: 'Saved', type: 'success' },
      { id: 2, message: 'Heads up', type: 'info' },
      { id: 3, message: 'Failed', type: 'error' },
    ]);

    fixture.detectChanges();

    const toasts = fixture.nativeElement.querySelectorAll('.pointer-events-auto');
    expect(toasts).toHaveLength(3);
    expect(toasts[0].textContent).toContain('Saved');
    expect(toasts[0].classList.contains('bg-green-50')).toBe(true);
    expect(toasts[1].textContent).toContain('Heads up');
    expect(toasts[1].classList.contains('bg-sky-50')).toBe(true);
    expect(toasts[2].textContent).toContain('Failed');
    expect(toasts[2].classList.contains('bg-red-50')).toBe(true);
    expect(toasts[2].textContent).toContain('✕');
  });

  it('removes a toast when its close button is clicked', () => {
    toastService.toasts.set([{ id: 1, message: 'Saved', type: 'success' }]);
    fixture.detectChanges();

    const closeButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    closeButton.click();
    fixture.detectChanges();

    expect(toastService.toasts()).toEqual([]);
  });
});
