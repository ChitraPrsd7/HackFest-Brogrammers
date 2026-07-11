import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface AppResponse {
  id: string;
  appName: string;
  clientId: string;
  clientSecret: string | null;
  clientType: 'PUBLIC' | 'CONFIDENTIAL';
  active: boolean;
  createdAt: string;
  redirectUris?: string[];
  postLogoutRedirectUris?: string[];
  scopes?: string[];
}

export interface CreateAppRequest {
  appName: string;
  clientType: 'PUBLIC' | 'CONFIDENTIAL';
  redirectUris: string[];
  postLogoutRedirectUris?: string[];
  scopes?: string[];
}

export interface UpdateAppRequest {
  appName?: string;
  redirectUris: string[];
  postLogoutRedirectUris?: string[];
  scopes?: string[];
  active: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class DeveloperService {
  private currentBaseUrlSubject = new BehaviorSubject<string>('http://localhost:8080');
  currentBaseUrl$ = this.currentBaseUrlSubject.asObservable();

  private connectionStatusSubject = new BehaviorSubject<'checking' | 'connected' | 'offline'>('checking');
  connectionStatus$ = this.connectionStatusSubject.asObservable();

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {
    this.checkConnection();
  }

  setBaseUrl(url: string) {
    this.currentBaseUrlSubject.next(url);
    this.checkConnection();
  }

  getBaseUrl(): string {
    return this.currentBaseUrlSubject.value;
  }

  checkConnection(): void {
    this.connectionStatusSubject.next('checking');
    const headers = this.getHeaders();
    
    this.http.get<any[]>(`${this.getBaseUrl()}/api/developer/apps`, { headers }).subscribe({
      next: () => {
        this.connectionStatusSubject.next('connected');
      },
      error: (err) => {
        console.warn('[DeveloperService] Backend connection failed:', err);
        this.connectionStatusSubject.next('offline');
      }
    });
  }

  private getHeaders(): HttpHeaders {
    const token = this.authService.getToken();
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : ''
    });
  }

  // 1. Get all developer apps
  getApps(): Observable<AppResponse[]> {
    return this.http.get<AppResponse[]>(`${this.getBaseUrl()}/api/developer/apps`, { headers: this.getHeaders() });
  }

  // 2. Get details for a single developer app
  getApp(appId: string): Observable<AppResponse> {
    return this.http.get<AppResponse>(`${this.getBaseUrl()}/api/developer/apps/${appId}`, { headers: this.getHeaders() });
  }

  // 3. Create a developer app
  createApp(req: CreateAppRequest): Observable<AppResponse> {
    return this.http.post<AppResponse>(`${this.getBaseUrl()}/api/developer/apps`, req, { headers: this.getHeaders() });
  }

  // 4. Update an existing developer app
  updateApp(appId: string, req: UpdateAppRequest): Observable<AppResponse> {
    return this.http.put<AppResponse>(`${this.getBaseUrl()}/api/developer/apps/${appId}`, req, { headers: this.getHeaders() });
  }

  // 5. Delete an app
  deleteApp(appId: string): Observable<any> {
    return this.http.delete(`${this.getBaseUrl()}/api/developer/apps/${appId}`, { headers: this.getHeaders() });
  }

  // 6. Rotate Client Secret (CONFIDENTIAL apps only)
  rotateSecret(appId: string): Observable<AppResponse> {
    return this.http.post<AppResponse>(`${this.getBaseUrl()}/api/developer/apps/${appId}/rotate-secret`, {}, { headers: this.getHeaders() });
  }
}
