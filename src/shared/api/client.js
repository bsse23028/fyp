// API CLIENT - the ONE place where the app talks to the backend.
//
//   import { api } from '../../shared/api/client';
//   const data = await api.post('/api/auth/login', { email, password });
//   const me   = await api.get('/api/auth/me');
//
// What it does for every request:
//   1. puts API_BASE_URL (src/shared/config.js) in front of the path
//   2. adds the login token, if we have one:   Authorization: Bearer <token>
//   3. sends and reads JSON  (api.upload sends a FormData form instead, e.g. a recording)
//   4. if the server answers with an error, it THROWS an Error whose message is the
//      server's own message (e.g. "Incorrect email or password."), so screens can show it
//   5. if the server answers 401 to a request that HAD a token, the login is over:
//      the token is deleted and the "unauthorized handler" runs (AuthContext.js uses it to
//      log the parent out and open the Log In screen)
//
// The token is saved in AsyncStorage, so the parent stays logged in after closing the app.
// The backend contract is backend/docs/API.md.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, API_TIMEOUT_MS } from '../config';
import { KEYS } from '../utils/storage';

// ----- the token -----

export function saveToken(token) {
  return AsyncStorage.setItem(KEYS.authToken, token);
}

export function getToken() {
  return AsyncStorage.getItem(KEYS.authToken);
}

export function clearToken() {
  return AsyncStorage.removeItem(KEYS.authToken);
}

// ----- what happens on a 401 -----

let unauthorizedHandler = null;

// AuthContext.js calls this once:  setUnauthorizedHandler(() => { ...log out... })
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// An Error that also remembers the HTTP status (0 = the server could not be reached).
function makeError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Sends a form with a file in it (a recording: { uri, name, type }).
// Expo's fetch cannot send such a file ("Unsupported FormDataPart implementation"), but the older
// XMLHttpRequest can, so forms go this way. It answers like fetch: { ok, status, text() }.
function sendForm(method, url, headers, form, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    Object.keys(headers).forEach((name) => xhr.setRequestHeader(name, headers[name]));
    xhr.onload = () =>
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        text: async () => xhr.responseText || '',
      });
    xhr.onerror = () => reject(new Error('network error'));
    xhr.onabort = () => reject(new Error('timed out'));
    signal.addEventListener('abort', () => xhr.abort());
    xhr.send(form);
  });
}

// ----- the request itself -----

// timeoutMs (optional) = wait longer than API_TIMEOUT_MS, e.g. while a recording uploads.
async function request(method, path, body, timeoutMs = API_TIMEOUT_MS) {
  const token = await getToken();
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;

  const headers = { Accept: 'application/json' };
  // A form sets its own Content-Type (with the "boundary" between its parts), so we leave it out.
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  // Give up when the server does not answer in time (e.g. a wrong IP address).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = isForm
      ? await sendForm(method, API_BASE_URL + path, headers, body, controller.signal)
      : await fetch(API_BASE_URL + path, {
          method,
          headers,
          body: body === undefined ? body : JSON.stringify(body),
          signal: controller.signal,
        });
  } catch (networkError) {
    // For the developer: shows which address was tried.
    console.warn(`KidBuddy API: could not reach ${API_BASE_URL}${path}`, networkError.message);
    throw makeError(0, 'We can’t reach the KidBuddy server. Check your Wi-Fi and try again.');
  } finally {
    clearTimeout(timer);
  }

  // Read the answer. (A 204 answer has no body at all.)
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = null; // not JSON (should not happen with our backend)
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      await clearToken();
      if (unauthorizedHandler) unauthorizedHandler();
    }
    const message = data && data.error ? data.error : `Something went wrong (error ${response.status}).`;
    const error = makeError(response.status, message);
    error.data = data; // the whole answer, e.g. { error, speechCheck: 'unavailable' }
    throw error;
  }
  return data;
}

// Short names for the kinds of request the app uses.
export const api = {
  upload: (path, form, timeoutMs) => request('POST', path, form, timeoutMs), // form = a FormData
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  patch: (path, body = {}) => request('PATCH', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};
