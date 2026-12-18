export function setButtonLoading(button, isLoading, loadingText, defaultText) {
  if (!button) return;
  button.disabled = isLoading;
  button.setAttribute('aria-busy', isLoading ? 'true' : 'false');
  button.textContent = isLoading ? loadingText : defaultText;
}

export function showAlert(element, type, message) {
  if (!element) return;
  element.className = `alert alert-${type}`;
  element.textContent = message;
  element.hidden = false;
}

export function clearAlert(element) {
  if (!element) return;
  element.textContent = '';
  element.hidden = true;
}
