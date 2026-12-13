import {DurableObject} from 'cloudflare:workers';
import {createService,edge,internalAsset,internalNews} from './service.mjs';
export class DipLensQuota extends DurableObject {
  constructor(ctx,env){super(ctx,env);this.snapshot=createService(ctx.storage,env);}
  async fetch(request){const id=internalAsset(request)??internalNews(request);if(!id)return new Response(null,{status:404});return this.snapshot(id);}
}
export default {fetch:edge};
