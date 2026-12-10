import './ui/styles.css';
import { App } from './app';

export const app = new App();
(window as unknown as { __dakar: App }).__dakar = app;

// Solo recargamos cuando un service worker NUEVO sustituye al anterior (no en la primera instalación).
let previousWorker = navigator.serviceWorker?.controller ?? null;
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  const current = navigator.serviceWorker.controller;
  const isUpdate = previousWorker !== null && current !== previousWorker;
  previousWorker = current;
  if (isUpdate) window.location.reload();
});
