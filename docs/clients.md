# Connect ChatGPT, Claude and Gemini

[Install](install.md) · [Handoff test](#verify-a-real-handoff) · [Troubleshooting](operations.md)

Start with the HTTPS origin of **your** deployed Worker plus `/mcp`. For example, `https://memory.example.org/mcp` is illustrative. A loopback demo cannot serve cloud clients. Use a new staging account or deployment with fictional data for demonstrations.

The same endpoint supports all three callback profiles. Provider menus, eligibility and confirmation rules change often. These steps were compared with the linked provider documentation in December 2026. The automated tests use each provider's callback format locally. They do not sign in to provider accounts.

**Want to skip the @ mention?** After connecting, use [step 8](install.md#8-save-and-resume-automatically) to add the same opt-in instructions to ChatGPT and Claude. It includes a test for saved decisions and a separate test for editing one shared file. Use Gemini manually in this workflow.

## Shared consent steps

1. Start the connection inside the client. Choose **OAuth** and **dynamic client registration (DCR)** where offered. Do not paste an owner key into provider settings. This Worker disables client ID metadata document registration (CIMD).
2. Verify the Worker hostname and the destination shown on its consent page. Client display names are self-reported. Decline requests you did not start.
3. Enter `demo` or a comma-separated list of up to ten projects, such as `demo,research`. Choose read-only initially by leaving the checkbox clear. Checking it grants saves, archive and restore for **all** selected projects. The CRM control appears only with an optional binding.
4. Enter the owner key only on the Worker. Choose **Connect**. Return to the provider, refresh the tool list and use a new chat. A memory-only reader should have three tools, a writer eight. Provider action approvals are independent.

## ChatGPT

1. On the web, open [Plugins](https://chatgpt.com/plugins). Select **+ → Add custom MCP server** if your account allows it. Access depends on the plan. OpenAI currently lists read and write tools for Business, Enterprise and Edu workspaces, where an administrator controls access, and read-only tools for Pro. Check the [current list](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) before you start.
2. Set the name to **JonahOS Memory** and enter the public HTTPS MCP URL. Choose OAuth and automatic registration (DCR). Review the risk notice and choose **I understand and want to continue** only for your own Worker. Then select **Create as a plugin**. Keep the installation private.
3. Follow the shared consent steps. Expect `chatgpt.com` as the destination. Supported callbacks are `/connector_platform_oauth_redirect` and `/connector/oauth/<id>` on that host.
4. Install or enable the private plugin. Start a new chat and select it with `@`. Ask to list the tools, then retrieve the exact project/key. If the option is missing, check workspace policy and use the owner console's **Copy handoff** after reviewing the content.

[OpenAI connection steps](https://developers.openai.com/plugins/deploy/connect-chatgpt) · [Availability and administration](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

## Claude

1. On the web, open [Connectors](https://claude.ai/customize/connectors), select **+ Add → Add custom connector**, paste the full MCP endpoint and choose **Continue**. On Team and Enterprise plans an owner adds it first under **Organization settings → Connectors**.
2. Check the name. Under **Sign-in method** choose **OAuth**, then **Automatic registration (DCR)**. Leave extra headers empty. The expected callback is `https://claude.ai/api/mcp/auth_callback`.
3. Add and connect. Complete the shared consent steps. Open a new conversation, turn the connector on under **+ → Connectors** and request `memory_history` for the test key.
4. If only three tools appear, confirm whether the Worker grant was intentionally read-only. To change the scope reconnect and reauthorize, then refresh this specific connector. Keep separate client-side confirmation settings for actions you want to review.

[Anthropic remote connector guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## Gemini

1. Use the [Gemini web app](https://gemini.google.com/) with a supported personal account. Google's current requirements include US availability, age 18+, English and History enabled. Work and school accounts can lack this feature.
2. Choose **Settings → Connected Apps**, sometimes under **Personal Intelligence**. In **Custom apps** choose **Add a custom app** and paste the full MCP endpoint. Try automatic registration first.
3. The expected destination is `oauth-redirect.googleusercontent.com` with an `/r/` or `/a/` callback path. Complete the shared consent steps.
4. In a new chat type `@` and select the connected app. Google currently requires manual confirmation for custom-app writes. Review the arguments before allowing a save. If automatic selection misses, try explicit selection before diagnosing server failure.

**If the form asks for a client ID and secret**, copy the exact redirect URI displayed by Gemini. In a private terminal run `node scripts/register.mjs`. Enter your own HTTPS Worker origin without `/mcp` and the redirect URI when prompted. Verify the destination before typing `register`. This creates a client on that Worker. Put the returned client ID and client secret into the fields under **Advanced features → Show more**. Keep both private. The owner key is a separate credential. If the callback fails validation, stop and check the provider documentation.

[Google custom app requirements and limitations](https://support.google.com/gemini/answer/17209137?hl=en)

## Verify a real handoff

Use separate new conversations on a staging instance. Authorize ChatGPT and Claude for writes to `demo` only. Give Gemini read-only access. Choose a new key if history already exists. Keep the source chat and other answers out of subsequent prompts.

**ChatGPT**

> Read history for demo/reef-test. If it is empty, use save_checkpoint with expected_version 0. Title is Reef survey. Objective is to identify species offline. Record the decision to keep photos on-device. Current state is “12 cards indexed”. Next action is “Test search in airplane mode”. Source is “Fictional survey”. Read back and report the version. Stop on any conflict.

**Claude**

> Find the Reef survey through live tools. Report its objective, decision and next action before changing anything. If demo/reef-test is active at v1, save a checkpoint update against v1. Add “Airplane mode search passed” to completed work, set current state to “Offline search verified” and next action to “Test keyboard navigation”. Use source “Fictional field test”. Read back and verify the original decision is still present.

**Gemini**

> Retrieve demo/reef-test from the connected app and inspect both revisions. Report the objective, decision, completed test, next action and author of each revision. Make no changes.

Expect v2 with both the on-device decision and keyboard task. Confirm the same result in the browser. If one client lacks native support, record that gap. A pasted summary cannot independently verify connector access. To check automatic use separately in ChatGPT and Claude, follow the [fresh-chat test](install.md#8-save-and-resume-automatically). Record whether selection and confirmation were needed.

## Capturing vendor evidence

Use a fresh profile with an empty sidebar and fictional project data only. Confirm no production connectors are selected. Capture each successful tool result with its version visible, hiding unrelated account UI. Exclude the address bar, profile, private URLs, tokens and authorization pages with populated fields. Use the operating system's area capture. If sensitive content is visible, discard the image and capture again. Record date, client, access level and whether selection was manual. Review at full resolution before adding any images to the repository.
