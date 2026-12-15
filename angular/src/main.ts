import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { downgradeComponent, UpgradeModule } from '@angular/upgrade/static';
import { AppModule } from './app/app-module';
import { PocPageComponent } from './app/poc-page.component';

const angularJS = (window as Window & { angular: angular.IAngularStatic }).angular;

angularJS
  .module('dashboard')
  .directive(
    'hybridPoc',
    downgradeComponent({ component: PocPageComponent }),
  );

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .then((platformRef) => {
    platformRef.injector.get(UpgradeModule).bootstrap(document.body, ['dashboard']);
  })
  .catch((error) => {
    console.error('Angular hybrid bootstrap failed', error);
    throw error;
  });
