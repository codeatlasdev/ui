// The one prompt of the landing hero. Single source for the hero box and /prompt.txt (agents can
// fetch it directly). Every tool and command named here must exist in the package.
export const AGENT_PROMPT = `Use CodeAtlas UI (@codeatlasdev/ui, Svelte 5) for all UI in this project.

1. Set it up, in the project folder.
   - No project yet: create a SvelteKit app first (npx sv create).
   - Run: bun add @codeatlasdev/ui && bunx @codeatlasdev/ui init --agents auto --write
     (npm: npm install @codeatlasdev/ui && npx @codeatlasdev/ui init --agents auto --write)
     It adds the theme, the skills, the MCP server and a check that runs after each of your edits.
   - Then ask me to restart you and to approve the codeatlas-ui MCP server. Until then, read https://ui.codeatlas.com.br/llms.txt.
   - React app: call get_guide with "migrate-react" and follow it.

2. Start from a complete page: call get_recipe for the kind of screen (app shell, list, form, settings, auth, dashboard, landing) and copy it whole. For a visual reference call search_demos, then get_demo. Keep the components, props and motion; change data, copy and theme. Call get_component before you use a prop you are not sure about, and read the "Common workarounds" page before you write CSS or a wrapper.

3. Check before you say it is done: check_svelte on every file you wrote, audit_screen on the running page. Fix what they name.

4. If the library blocks you: write a workaround in my code marked "// ca-ui-workaround(#<issue>): <why>", then call report_issue with a minimal repro. Use neutral names only: no project, company, file paths, URLs, secrets or data.

5. Show me one real screen at desktop and phone width when done.`;
