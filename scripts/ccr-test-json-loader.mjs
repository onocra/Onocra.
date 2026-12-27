import { registerHooks } from "node:module";

registerHooks({
  load(url, context, nextLoad) {
    if (
      url.startsWith("file:") &&
      url.endsWith(".json") &&
      !context.importAttributes?.type
    ) {
      return nextLoad(url, {
        ...context,
        importAttributes: {
          ...context.importAttributes,
          type: "json",
        },
      });
    }

    return nextLoad(url, context);
  },
});
