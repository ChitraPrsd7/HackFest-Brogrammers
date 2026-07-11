import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';

export interface LoginPayload {
  email: string;
  password: string;
  remember: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  role: string;
  password: string;
  confirmPassword: string;
  accessCode: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private baseUrl = 'http://localhost:8080';
  private _isLoggedIn = false;

  constructor(private http: HttpClient) {
    // Check if token exists on init
    const token = this.getToken();
    if (token) {
      this._isLoggedIn = true;
    }
  }

  login(payload: LoginPayload): Observable<{ success: boolean; token?: string; error?: string }> {
    console.log('[AuthService] login payload:', payload);

    const body = {
      phoneNumber: payload.email,
      password: payload.password
    };

    return this.http.post<any>(`${this.baseUrl}/api/developer/apps/login`, body).pipe(
      map(res => {
        const token = res.access_token;
        if (token) {
          this.setToken(token);
          this._isLoggedIn = true;
          return { success: true, token };
        }
        return { success: false, error: 'Invalid response from server' };
      })
    );
  }

  register(payload: RegisterPayload): Observable<{ success: boolean; message?: string }> {
    console.log('[AuthService] register payload:', payload);
    return of({ success: true, message: 'Account created successfully' });
  }

  isLoggedIn(): boolean {
    return this._isLoggedIn || !!this.getToken();
  }

  setToken(token: string): void {
    localStorage.setItem('orchid_token', token);
  }

  getToken(): string | null {
    return localStorage.getItem('orchid_token');
  }

  logout(): void {
    this._isLoggedIn = false;
    localStorage.removeItem('orchid_token');
  }
}
