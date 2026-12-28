/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BFF_BASE?: string;
  /** Dev only: prefill the chat's "Connect to platform-core" form. Not secrets, but specific to one local database. */
  readonly VITE_CHAT_TENANT_ID?: string;
  readonly VITE_CHAT_WORKSPACE_ID?: string;
}
