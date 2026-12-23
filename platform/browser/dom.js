export const $ = (x) => document.getElementById(x);
// The third argument is a class name, or an object of properties.
export function el(tag, text, props) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  return Object.assign(e, typeof props === 'string' ? { className:props } : props);
}
