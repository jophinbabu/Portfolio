/**
 * What a tool can do that matters for leaks. A tool can do more than one.
 * P: it reads private data. U: it reads text that a stranger may have written. O: what it sends can leave the company.
 */
export type Power = "P" | "U" | "O";
export const POWERS: Power[] = ["P", "U", "O"];
export type Tool = { name: string; can: Power[]; /** It changes something. That is no leak, but a stranger should not be able to order it. */ changes?: boolean; why?: string };
export type Server = { id: string; name: string; /** Found in a config by these words. */ find: string[]; tools: Tool[]; /** Part of the AI app itself, so a gateway never sees it. */ builtIn?: boolean; tip?: string };

const t = (name: string, can = "", why?: string): Tool => ({ name, can: can.split("") as Power[], ...(why ? { why } : {}) });
const w = (name: string): Tool => ({ name, can: [], changes: true });

/** Real tool names, read from the official packages and docs in December 2026. The labels are my own reading of what each tool does. */
export const CATALOG: Server[] = [
  { id: "github", name: "GitHub", find: ["github"], tools: [
    t("get_file_contents", "PU", "Reads private code, and public code that anyone can write"), t("search_code", "PU", "Finds private and public code"), t("list_commits", "P"),
    t("issue_read", "PU", "Anyone can open an issue on a public repository"), t("list_issues", "PU", "Anyone can open an issue on a public repository"), t("search_issues", "PU"), t("pull_request_read", "PU", "Anyone can open a pull request on a public repository"),
    t("issue_write", "O", "The text is public on a public repository"), t("add_issue_comment", "O", "The comment is public on a public repository"), t("create_pull_request", "O", "The change is public on a public repository"), t("create_or_update_file", "O", "The file is public on a public repository"), w("merge_pull_request")] },
  { id: "slack", name: "Slack", find: ["slack"], tools: [
    t("slack_search_public_and_private", "P"), t("slack_read_channel", "P"), t("slack_read_thread", "P"), t("slack_search_users", "P"), t("slack_send_message", "O", "A link in a message is opened for its preview, and the link can carry data"), t("slack_schedule_message", "O"), t("slack_send_message_draft")] },
  { id: "gmail", name: "Gmail", find: ["gmail"], tools: [
    t("search_threads", "PU", "Anyone can send you an email"), t("get_thread", "PU", "Anyone can send you an email"), t("send_message", "O"), t("reply", "O"), t("forward", "O"), t("create_draft"), w("label_thread")] },
  { id: "google-drive", name: "Google Drive", find: ["drive", "gdrive"], tools: [
    t("search_files", "P"), t("read_file_content", "PU", "Strangers can share a document with you"), t("share_file", "O", "It can share a file with anyone"), w("create_file"), w("update_file")] },
  { id: "notion", name: "Notion", find: ["notion"], tools: [t("notion-search", "P"), t("notion-fetch", "P"), t("notion-query-data-sources", "P"), w("notion-create-pages"), w("notion-update-page"), w("notion-create-comment")] },
  { id: "linear", name: "Linear", find: ["linear"], tools: [t("list_issues", "P"), t("get_issue", "P"), t("list_comments", "P"), w("save_issue"), w("save_comment")] },
  { id: "postgres", name: "Postgres", find: ["postgres", "pg"], tools: [t("query", "PU", "Rows can hold text that your customers typed")] },
  { id: "supabase", name: "Supabase", find: ["supabase"], tip: "Start the server with read_only=true, then execute_sql can't write any more.", tools: [
    t("execute_sql", "PUO", "It reads all rows, some typed by customers, and can write to rows that customers see"), t("list_tables", "P"), t("get_logs", "PU", "Logs hold text from outside requests"), w("apply_migration"), t("search_docs")] },
  { id: "sentry", name: "Sentry", find: ["sentry"], tools: [t("search_issues", "PU", "An error can hold text that a visitor typed"), t("search_events", "PU"), t("find_projects", "P"), w("update_issue")] },
  { id: "filesystem", name: "Files on this computer", find: ["filesystem", "file-system"], tools: [t("read_text_file", "P"), t("read_multiple_files", "P"), t("list_directory", "P"), t("search_files", "P"), w("write_file"), w("edit_file")] },
  { id: "brave-search", name: "Brave Search", find: ["brave"], tools: [t("brave_web_search", "U", "Search results come from anyone's website"), t("brave_news_search", "U")] },
  { id: "fetch", name: "Fetch", find: ["fetch"], tools: [t("fetch", "UO", "It opens any website, and the address itself can carry data out")] },
  { id: "playwright", name: "Playwright", find: ["playwright", "puppeteer", "browser"], tools: [
    t("browser_navigate", "UO", "It opens any website, and the address itself can carry data out"), t("browser_snapshot", "U"), t("browser_take_screenshot", "U"), t("browser_click", "O"), t("browser_type", "O"), t("browser_fill_form", "O")] },
  { id: "context7", name: "Context7", find: ["context7"], tools: [t("resolve-library-id"), t("query-docs", "U", "Anyone can publish a library and its docs")] },
  { id: "app-web", name: "Built-in web access", find: [], builtIn: true, tip: "Turn it off in the settings of your AI app.", tools: [t("web fetch", "UO", "It opens any website, and the address itself can carry data out")] },
  { id: "app-terminal", name: "Built-in terminal", find: [], builtIn: true, tip: "Run it in a sandbox without internet access.", tools: [t("terminal", "PUO", "A command can read your files, open websites and send data")] },
];
export const serverById = (id: string) => CATALOG.find((s) => s.id === id);
