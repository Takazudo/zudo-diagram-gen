import type { PageContext, PathsContext, StaticPropsContext } from '@takazudo/zfb/content';
import type { JSX } from '@takazudo/zfb/zudo-react/jsx-runtime';
import { routeContext } from 'virtual:zudo-doc-route-context';
import {
  getDocPageStaticProps,
  type RouteContextPayload,
} from '@takazudo/zudo-doc/route-context';
import { createChromeLoader } from '@takazudo/zudo-doc/chrome';
import { chromeBindings } from 'virtual:zudo-doc-chrome-bindings';
import type { DocPageBaseProps, DocRouteProps } from '@takazudo/zudo-doc/doc-page-props';
// Keep the client island statically reachable by zfb's island scanner.
import '../../src/chrome-bindings';

const payload = routeContext as unknown as RouteContextPayload;
const { settings } = payload;
const loadPage = createChromeLoader(payload, chromeBindings);

export const frontmatter = { title: 'Docs' };

export async function paths({
  content,
}: PathsContext): Promise<Array<{ params: { slug: string[] }; props: DocRouteProps }>> {
  const { routeCtx } = await loadPage(content);
  const locale = routeCtx.defaultLocale;
  const source = routeCtx.resolveNavSource(locale, undefined);
  return routeCtx
    .buildDocRouteEntries({
      source,
      locale,
      routeSig: `docs;${locale}`,
    })
    .map((item) => ({
      params: { slug: item.slugParams },
      props: item.props as DocRouteProps,
    }));
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, settings);

type PageArgs = DocPageBaseProps & { params: { slug: string[] } };

export default async function DocsPage(
  props: PageArgs,
  { content }: PageContext,
): Promise<JSX.Element> {
  const { routeCtx, chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: routeCtx.defaultLocale,
    docHistoryContentDir: routeCtx.settings.docsDir,
  });
}
