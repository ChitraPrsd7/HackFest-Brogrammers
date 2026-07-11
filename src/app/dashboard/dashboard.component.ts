import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { DeveloperService, AppResponse, CreateAppRequest, UpdateAppRequest } from './developer.service';

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  isSidebarCollapsed = false;
  selectedProject = 'OneIDNepal - DevConsole';
  currentTab = 'overview';

  // Code snippets for developer guides
  curlLoginCommand = `curl -X POST http://localhost:8080/api/auth/login \\
 -H "Content-Type: application/json" \\
 -d '{
  "phoneNumber": "9818715143",
  "password": "password"
 }'`;

  curlListAppsCommand = `curl http://localhost:8080/api/developer/apps \\
 -H "Authorization: Bearer <access_token>"`;

  curlCreateAppCommand = `curl -X POST http://localhost:8080/api/developer/apps \\
 -H "Authorization: Bearer $TOKEN" \\
 -H "Content-Type: application/json" \\
 -d '{
  "appName": "My Backend Service",
  "clientType": "CONFIDENTIAL",
  "redirectUris": ["https://example.com/callback"]
 }'`;

  simulatedJsonResponseBasic = `{
  "sub": "usr_9a2b8c3d4e5f",
  "auth_time": 1783850122,
  "iss": "https://auth.oneidnepal.gov.np",
  "profile": {
    "fullName": "Ram Bahadur Thapa",
    "gender": "Male",
    "district": "Kathmandu"
  }
}`;

  simulatedJsonResponseFull = `{
  "sub": "usr_9a2b8c3d4e5f",
  "auth_time": 1783850122,
  "iss": "https://auth.oneidnepal.gov.np",
  "profile": {
    "fullName": "Ram Bahadur Thapa",
    "gender": "Male",
    "district": "Kathmandu"
  },
  "citizenship_data": {
    "citizenshipNumber": "27-01-78-01932",
    "issuedDistrict": "Kathmandu",
    "issuedDate": "2018-05-12",
    "fatherName": "Hari Bahadur Thapa"
  }
}`;

  // Stats for the console
  stats = {
    totalApps: 0,
    publicApps: 0,
    confidentialApps: 0,
    activeApps: 0
  };

  // Live state
  apps: AppResponse[] = [];
  filteredApps: AppResponse[] = [];
  searchTerm = '';
  connectionStatus: 'checking' | 'connected' | 'offline' = 'checking';
  apiBaseUrl = '';
  apiError = '';

  // App Creation Form State
  isCreating = false;
  createFormStep = 1;
  createAppForm!: FormGroup;
  createRedirectUris: string[] = ['http://localhost:4200/callback'];
  createPostLogoutRedirectUris: string[] = ['http://localhost:4200/'];
  createScopes = {
    openid: true, // auto-added, always true
    profile: true,
    email: false,
    citizenship_data: false,
    driving_license: false
  };

  // App Editing Form State
  isEditing = false;
  editingApp: AppResponse | null = null;
  editAppForm!: FormGroup;
  editRedirectUris: string[] = [];
  editPostLogoutRedirectUris: string[] = [];
  editScopes = {
    openid: true,
    profile: false,
    email: false,
    citizenship_data: false,
    driving_license: false
  };

  // Secret display details after creation or rotation
  showSecretModal = false;
  secretModalApp: AppResponse | null = null;
  secretModalSecret = '';

  // Scope request approval modal
  showScopeApprovalModal = false;
  pendingScopeApproval = '';
  scopeApprovalPurpose = '';

  // Activity logs timeline
  recentLogs: Array<{time: string, type: 'create'|'update'|'delete'|'rotate'|'system', desc: string}> = [
    { time: 'Just now', type: 'system', desc: 'Developer Console loaded successfully' }
  ];

  // Forms error validation messages
  createUriErrors: string[] = [];
  editUriErrors: string[] = [];

  constructor(
    private router: Router,
    private fb: FormBuilder,
    public devService: DeveloperService
  ) {}

  ngOnInit(): void {
    // Initialize forms
    this.initCreateForm();
    this.initEditForm();

    // Subscribe to developer service states
    this.devService.connectionStatus$.subscribe(status => this.connectionStatus = status);
    this.devService.currentBaseUrl$.subscribe(url => this.apiBaseUrl = url);

    // Initial load
    this.loadApps();
  }

  // Reload applications
  loadApps(): void {
    this.apiError = '';
    this.devService.getApps().subscribe({
      next: (apps) => {
        this.apps = apps;
        this.filterApps();
        this.calculateStats();
      },
      error: (err) => {
        console.error('Failed to load apps:', err);
        this.apiError = 'Failed to communicate with OneIDNepal API Server. Make sure the server is running on ' + this.apiBaseUrl;
        this.apps = [];
        this.filterApps();
        this.calculateStats();
      }
    });
  }

  calculateStats(): void {
    this.stats.totalApps = this.apps.length;
    this.stats.publicApps = this.apps.filter(a => a.clientType === 'PUBLIC').length;
    this.stats.confidentialApps = this.apps.filter(a => a.clientType === 'CONFIDENTIAL').length;
    this.stats.activeApps = this.apps.filter(a => a.active).length;
  }

  filterApps(): void {
    if (!this.searchTerm.trim()) {
      this.filteredApps = [...this.apps];
    } else {
      const term = this.searchTerm.toLowerCase();
      this.filteredApps = this.apps.filter(a =>
        a.appName.toLowerCase().includes(term) ||
        a.clientId.toLowerCase().includes(term) ||
        a.clientType.toLowerCase().includes(term)
      );
    }
  }

  // ════════════ App Creation Wizard Helpers ════════════

  initCreateForm(): void {
    this.createAppForm = this.fb.group({
      appName: ['', [Validators.required, Validators.minLength(2)]],
      clientType: ['PUBLIC', Validators.required]
    });
  }

  startCreateApp(): void {
    this.isCreating = true;
    this.createFormStep = 1;
    this.initCreateForm();
    this.createRedirectUris = ['http://localhost:4200/callback'];
    this.createPostLogoutRedirectUris = ['http://localhost:4200/'];
    this.createScopes = {
      openid: true,
      profile: true,
      email: false,
      citizenship_data: false,
      driving_license: false
    };
    this.createUriErrors = [];
  }

  cancelCreate(): void {
    this.isCreating = false;
    this.createFormStep = 1;
  }

  nextCreateStep(): void {
    if (this.createFormStep === 1 && this.createAppForm.invalid) {
      this.createAppForm.markAllAsTouched();
      return;
    }

    if (this.createFormStep === 2) {
      // Validate Redirect URIs
      this.createUriErrors = [];
      let hasError = false;
      
      if (this.createRedirectUris.length === 0) {
        this.createUriErrors.push('At least one redirect URI is required.');
        hasError = true;
      }

      this.createRedirectUris.forEach((uri, index) => {
        const val = this.validateRedirectUri(uri);
        if (!val.valid) {
          this.createUriErrors.push(`Redirect URI #${index + 1}: ${val.error}`);
          hasError = true;
        }
      });

      this.createPostLogoutRedirectUris.forEach((uri, index) => {
        if (uri.trim()) {
          const val = this.validateRedirectUri(uri);
          if (!val.valid) {
            this.createUriErrors.push(`Post-Logout URI #${index + 1}: ${val.error}`);
            hasError = true;
          }
        }
      });

      if (hasError) return;
    }

    this.createFormStep++;
  }

  prevCreateStep(): void {
    if (this.createFormStep > 1) {
      this.createFormStep--;
    }
  }

  addRedirectUri(type: 'create' | 'edit'): void {
    if (type === 'create') {
      this.createRedirectUris.push('');
    } else {
      this.editRedirectUris.push('');
    }
  }

  removeRedirectUri(type: 'create' | 'edit', index: number): void {
    if (type === 'create') {
      this.createRedirectUris.splice(index, 1);
    } else {
      this.editRedirectUris.splice(index, 1);
    }
  }

  addPostLogoutRedirectUri(type: 'create' | 'edit'): void {
    if (type === 'create') {
      this.createPostLogoutRedirectUris.push('');
    } else {
      this.editPostLogoutRedirectUris.push('');
    }
  }

  removePostLogoutRedirectUri(type: 'create' | 'edit', index: number): void {
    if (type === 'create') {
      this.createPostLogoutRedirectUris.splice(index, 1);
    } else {
      this.editPostLogoutRedirectUris.splice(index, 1);
    }
  }

  trackByIndex(index: number, obj: any): any {
    return index;
  }

  submitCreateApp(): void {
    const { appName, clientType } = this.createAppForm.value;
    
    // Scopes array mapping
    const scopesList: string[] = ['openid'];
    if (this.createScopes.profile) scopesList.push('profile');
    if (this.createScopes.email) scopesList.push('email');
    if (this.createScopes.citizenship_data) scopesList.push('citizenship_data');
    if (this.createScopes.driving_license) scopesList.push('driving_license');

    const newAppReq: CreateAppRequest = {
      appName: appName.trim(),
      clientType,
      redirectUris: this.createRedirectUris.filter(u => u.trim() !== ''),
      postLogoutRedirectUris: this.createPostLogoutRedirectUris.filter(u => u.trim() !== ''),
      scopes: scopesList
    };

    this.devService.createApp(newAppReq).subscribe({
      next: (createdApp) => {
        this.loadApps();
        this.isCreating = false;
        
        // Add log
        this.recentLogs.unshift({
          time: 'Just now',
          type: 'create',
          desc: `Client Application <strong>${createdApp.appName}</strong> created.`
        });

        // Show credentials popup, especially if secret is present
        if (createdApp.clientType === 'CONFIDENTIAL' && createdApp.clientSecret) {
          this.secretModalApp = createdApp;
          this.secretModalSecret = createdApp.clientSecret;
          this.showSecretModal = true;
        } else {
          this.secretModalApp = createdApp;
          this.secretModalSecret = '';
          this.showSecretModal = true;
        }
      },
      error: (err) => {
        console.error('Failed to create app:', err);
        alert('Could not create app. Validate fields and try again.');
      }
    });
  }

  // ════════════ Edit App Helpers ════════════

  initEditForm(): void {
    this.editAppForm = this.fb.group({
      appName: ['', [Validators.required, Validators.minLength(2)]],
      active: [true, Validators.required]
    });
  }

  startEditApp(app: AppResponse): void {
    this.isEditing = true;
    this.editingApp = app;
    this.editAppForm.setValue({
      appName: app.appName,
      active: app.active
    });

    this.editRedirectUris = app.redirectUris ? [...app.redirectUris] : [''];
    this.editPostLogoutRedirectUris = app.postLogoutRedirectUris ? [...app.postLogoutRedirectUris] : [''];
    
    // Reset edit scopes
    const appScopes = app.scopes || [];
    this.editScopes = {
      openid: true,
      profile: appScopes.includes('profile'),
      email: appScopes.includes('email'),
      citizenship_data: appScopes.includes('citizenship_data'),
      driving_license: appScopes.includes('driving_license')
    };
    
    this.editUriErrors = [];
  }

  cancelEdit(): void {
    this.isEditing = false;
    this.editingApp = null;
  }

  submitEditApp(): void {
    if (!this.editingApp) return;

    if (this.editAppForm.invalid) {
      this.editAppForm.markAllAsTouched();
      return;
    }

    // Validate edit redirect URIs
    this.editUriErrors = [];
    let hasError = false;
    
    this.editRedirectUris.forEach((uri, index) => {
      const val = this.validateRedirectUri(uri);
      if (!val.valid) {
        this.editUriErrors.push(`Redirect URI #${index + 1}: ${val.error}`);
        hasError = true;
      }
    });

    this.editPostLogoutRedirectUris.forEach((uri, index) => {
      if (uri.trim()) {
        const val = this.validateRedirectUri(uri);
        if (!val.valid) {
          this.editUriErrors.push(`Post-Logout URI #${index + 1}: ${val.error}`);
          hasError = true;
        }
      }
    });

    if (hasError) return;

    const { appName, active } = this.editAppForm.value;

    const scopesList: string[] = ['openid'];
    if (this.editScopes.profile) scopesList.push('profile');
    if (this.editScopes.email) scopesList.push('email');
    if (this.editScopes.citizenship_data) scopesList.push('citizenship_data');
    if (this.editScopes.driving_license) scopesList.push('driving_license');

    const updateReq: UpdateAppRequest = {
      appName: appName.trim(),
      redirectUris: this.editRedirectUris.filter(u => u.trim() !== ''),
      postLogoutRedirectUris: this.editPostLogoutRedirectUris.filter(u => u.trim() !== ''),
      scopes: scopesList,
      active
    };

    this.devService.updateApp(this.editingApp.id, updateReq).subscribe({
      next: (res) => {
        this.loadApps();
        this.isEditing = false;
        this.editingApp = null;

        this.recentLogs.unshift({
          time: 'Just now',
          type: 'update',
          desc: `Client Application <strong>${res.appName}</strong> updated details.`
        });
      },
      error: (err) => {
        console.error('Update app failed:', err);
        alert('Could not update application settings.');
      }
    });
  }

  // ════════════ Delete & Rotation Operations ════════════

  onToggleActive(app: AppResponse, event: any): void {
    const isChecked = event.target.checked;
    const req: UpdateAppRequest = {
      appName: app.appName,
      redirectUris: app.redirectUris || [],
      postLogoutRedirectUris: app.postLogoutRedirectUris || [],
      scopes: app.scopes || [],
      active: isChecked
    };

    this.devService.updateApp(app.id, req).subscribe({
      next: (res) => {
        app.active = res.active;
        this.calculateStats();
        this.recentLogs.unshift({
          time: 'Just now',
          type: 'update',
          desc: `Application <strong>${app.appName}</strong> status toggled to <strong>${res.active ? 'Active' : 'Inactive'}</strong>.`
        });
      },
      error: () => {
        event.target.checked = !isChecked; // revert
        alert('Failed to toggle status.');
      }
    });
  }

  onDeleteApp(app: AppResponse): void {
    if (confirm(`Are you absolutely sure you want to delete ${app.appName}? This action is permanent and cannot be undone.`)) {
      this.devService.deleteApp(app.id).subscribe({
        next: () => {
          this.loadApps();
          this.recentLogs.unshift({
            time: 'Just now',
            type: 'delete',
            desc: `Client App <strong>${app.appName}</strong> has been deleted.`
          });
        },
        error: (err) => {
          console.error('Failed to delete app:', err);
        }
      });
    }
  }

  onRotateSecret(app: AppResponse): void {
    if (app.clientType !== 'CONFIDENTIAL') {
      alert('Only confidential clients can rotate secrets.');
      return;
    }

    if (confirm('WARNING: Rotating the client secret will immediately invalidate the old secret. Active integrations using the old secret will break. Rotate now?')) {
      this.devService.rotateSecret(app.id).subscribe({
        next: (updated) => {
          this.loadApps();
          this.recentLogs.unshift({
            time: 'Just now',
            type: 'rotate',
            desc: `Rotated client secret for <strong>${app.appName}</strong>.`
          });

          this.secretModalApp = updated;
          this.secretModalSecret = updated.clientSecret || '';
          this.showSecretModal = true;
        },
        error: (err) => {
          console.error('Rotate secret failed:', err);
          alert('Could not rotate secret.');
        }
      });
    }
  }

  // ════════════ Scope Approval Mock Request ════════════

  openScopeApproval(scopeName: string): void {
    this.pendingScopeApproval = scopeName;
    this.scopeApprovalPurpose = '';
    this.showScopeApprovalModal = true;
  }

  submitScopeApproval(): void {
    if (!this.scopeApprovalPurpose.trim()) {
      alert('Please explain the administrative purpose of this request.');
      return;
    }

    // Mock API call to request approval
    alert(`Scope request for "${this.pendingScopeApproval}" has been submitted to the OneIDNepal Government Verification Commission. Please wait 3-5 business days for manual verification.`);
    
    this.recentLogs.unshift({
      time: 'Just now',
      type: 'system',
      desc: `Submitted scope request approval for <strong>${this.pendingScopeApproval}</strong>.`
    });

    this.showScopeApprovalModal = false;
    this.pendingScopeApproval = '';
    this.scopeApprovalPurpose = '';
  }

  // ════════════ Helper Validation & Operations ════════════

  validateRedirectUri(uri: string): { valid: boolean; error?: string } {
    if (!uri || !uri.trim()) return { valid: false, error: 'URI cannot be blank.' };
    
    try {
      // Must be an absolute URI
      if (!uri.startsWith('http://') && !uri.startsWith('https://')) {
        return { valid: false, error: 'Must include scheme (http:// or https://).' };
      }

      const url = new URL(uri);
      
      // Must not contain fragment
      if (url.hash) {
        return { valid: false, error: 'Must not contain fragments (#).' };
      }

      // Must be https unless localhost or 127.0.0.1
      const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      if (!isLocalhost && url.protocol !== 'https:') {
        return { valid: false, error: 'Must use HTTPS security protocol.' };
      }

      return { valid: true };
    } catch (e) {
      return { valid: false, error: 'Must be a valid, parseable URI.' };
    }
  }

  copyToClipboard(val: string): void {
    navigator.clipboard.writeText(val);
    alert('Copied to clipboard!');
  }

  closeSecretModal(): void {
    this.showSecretModal = false;
    this.secretModalApp = null;
    this.secretModalSecret = '';
  }

  // Base URL and Settings toggling
  changeBaseUrl(url: string) {
    this.devService.setBaseUrl(url);
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  logout() {
    localStorage.removeItem('orchid_token');
    this.router.navigate(['/auth/login']);
  }
}
