import {clientsClaim as workbox_core_clientsClaim} from '/Users/nithi/Desktop/Claude-Projects/Nhancio-Projects/Rava/node_modules/workbox-core/clientsClaim.mjs';
import {precacheAndRoute as workbox_precaching_precacheAndRoute} from '/Users/nithi/Desktop/Claude-Projects/Nhancio-Projects/Rava/node_modules/workbox-precaching/precacheAndRoute.mjs';
import {cleanupOutdatedCaches as workbox_precaching_cleanupOutdatedCaches} from '/Users/nithi/Desktop/Claude-Projects/Nhancio-Projects/Rava/node_modules/workbox-precaching/cleanupOutdatedCaches.mjs';
import {registerRoute as workbox_routing_registerRoute} from '/Users/nithi/Desktop/Claude-Projects/Nhancio-Projects/Rava/node_modules/workbox-routing/registerRoute.mjs';
import {NavigationRoute as workbox_routing_NavigationRoute} from '/Users/nithi/Desktop/Claude-Projects/Nhancio-Projects/Rava/node_modules/workbox-routing/NavigationRoute.mjs';
import {createHandlerBoundToURL as workbox_precaching_createHandlerBoundToURL} from '/Users/nithi/Desktop/Claude-Projects/Nhancio-Projects/Rava/node_modules/workbox-precaching/createHandlerBoundToURL.mjs';/**
 * Welcome to your Workbox-powered service worker!
 *
 * You'll need to register this file in your web app.
 * See https://goo.gl/nhQhGp
 *
 * The rest of the code is auto-generated. Please don't update this file
 * directly; instead, make changes to your Workbox build configuration
 * and re-run your build process.
 * See https://goo.gl/2aRDsh
 */








self.skipWaiting();

workbox_core_clientsClaim();


/**
 * The precacheAndRoute() method efficiently caches and responds to
 * requests for URLs in the manifest.
 * See https://goo.gl/S9QRab
 */
workbox_precaching_precacheAndRoute([
  {
    "url": "index.html",
    "revision": "9dce349f05d912b7911843f6cb47f507"
  },
  {
    "url": "assets/workbox-window.prod.es5-vqzQaGvo.js",
    "revision": null
  },
  {
    "url": "assets/index-oH11R87h.css",
    "revision": null
  },
  {
    "url": "assets/index-BpIe9mPJ.js",
    "revision": null
  },
  {
    "url": "manifest.webmanifest",
    "revision": "47cd71580df6622a1f1f58350748767b"
  }
], {});
workbox_precaching_cleanupOutdatedCaches();
workbox_routing_registerRoute(new workbox_routing_NavigationRoute(workbox_precaching_createHandlerBoundToURL("index.html")));






