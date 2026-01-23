const { contextBridge } = require("electron");

const getApiBaseUrl = () => {
  const prefix = "--polygnomic-api-base-url=";
  const arg = process.argv.find(entry => entry.startsWith(prefix));
  if (!arg) return undefined;
  return arg.slice(prefix.length);
};

contextBridge.exposeInMainWorld("polygnomic", {
  apiBaseUrl: getApiBaseUrl()
});
