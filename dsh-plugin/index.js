/**
 * Host plugin for the Tailor DSH bundle. Registers the read-only state route
 * on the DSH webServer; the client half renders the native panel.
 */
import {
  createRouteHandler,
  resolvePluginOptions,
  ROUTE_PREFIX,
} from './host.js';

export const name = 'dsh-tailor-panel';
export const inject = ['webServer'];

export function apply(ctx, config = {}) {
  const options = resolvePluginOptions(config ?? {}, process.env, process.cwd());
  const handler = createRouteHandler(options);
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: (req, res) => handler(req, res),
      }),
    `dsh-tailor: ${ROUTE_PREFIX} route`,
  );
  ctx.logger?.info?.(
    `[dsh-tailor] read-only state route ready at ${ROUTE_PREFIX}/api/state (home: ${options.home})`,
  );
}
