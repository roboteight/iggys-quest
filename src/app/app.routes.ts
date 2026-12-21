import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, Routes } from '@angular/router';
import { levelById } from './game/levels';
import { ProgressService } from './progress.service';
import { dailyLevel } from './daily';
import { portalPool, portalSeed, portalStart } from './portal-run';

/** A level opens once the one before it is cleared. Add ?unlock=1 to the address to open any level (handy for testing). */
const levelOpen: CanActivateFn = (route: ActivatedRouteSnapshot) =>
  route.queryParamMap.has('unlock') || route.queryParamMap.has('daily') || route.queryParamMap.get('mode') === 'portal' || inject(ProgressService).unlocked(levelById(route.params['level']).id) || inject(Router).createUrlTree(['/'])

export const routes: Routes = [
  { path: '', title: 'Iggy’s Quest', loadComponent: () => import('./pages/landing').then((m) => m.LandingPage) },
  { path: 'levels', title: 'Choose a world – Iggy’s Quest', loadComponent: () => import('./pages/levels').then((m) => m.LevelsPage) },
  { path: 'play/:level', canActivate: [levelOpen], title: 'Play – Iggy’s Quest', loadComponent: () => import('./pages/play').then((m) => m.PlayPage) },
  { path: 'daily', canActivate: [() => inject(Router).createUrlTree(['/play', dailyLevel().id], { queryParams: { daily: 1 } })], children: [] },
  // the Portal Run: a new seed each time, starting in one of the worlds unlocked so far
  { path: 'portal', canActivate: [() => {
    const seed = portalSeed(), progress = inject(ProgressService);
    return inject(Router).createUrlTree(['/play', portalStart()], { queryParams: { mode: 'portal', run: seed } });
  }], children: [] },
  { path: 'play', title: 'Play – Iggy’s Quest', loadComponent: () => import('./pages/play').then((m) => m.PlayPage) },
  { path: 'how-to-play', title: 'How to play – Iggy’s Quest', loadComponent: () => import('./pages/how-to-play').then((m) => m.HowToPlayPage) },
  { path: 'settings', title: 'Settings – Iggy’s Quest', loadComponent: () => import('./pages/settings').then((m) => m.SettingsPage) },
  { path: 'soundtrack', title: 'Soundtrack – Iggy’s Quest', loadComponent: () => import('./pages/soundtrack').then((m) => m.SoundtrackPage) },
  { path: 'scores', title: 'High scores – Iggy’s Quest', loadComponent: () => import('./pages/scores').then((m) => m.ScoresPage) },
  { path: '**', redirectTo: '' },
];
