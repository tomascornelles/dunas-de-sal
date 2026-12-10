import './ui/styles.css';
import { App } from './app';

export const app = new App();
(window as unknown as { __dakar: App }).__dakar = app;
