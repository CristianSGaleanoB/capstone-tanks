import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AppComponent } from './app.component';
import { NotificationService } from './notification.service';
describe('AppComponent', () => {
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [AppComponent], providers: [{ provide: NotificationService, useValue: { notifications: () => of(), send: jasmine.createSpy().and.resolveTo() } }] }).compileComponents(); });
  it('renders the form and empty state', () => { const fixture = TestBed.createComponent(AppComponent); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('textarea')).not.toBeNull(); expect(fixture.nativeElement.textContent).toContain('No notifications received yet.'); });
});
