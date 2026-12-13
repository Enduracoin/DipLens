import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeNews, freshNews, headlineEvidence, headlineTopic, publicationRelation, articleUrl, NEWS_IDS, headlineBrief, headlineInquiry, relatedSupportedAssets } from '../src/features/news/data-access/news.ts'
const start=1797123600, now=start+30
const article=(overrides={})=>({title:'Example security attack in Solana',source:'Example publisher',url:'https://publisher.example/story',postedAt:start-5,relatedCoinIds:['solana'],...overrides})
const payload=(items=[article()],asset='SOL')=>({version:1,asset,coinId:NEWS_IDS[asset],retrievedAt:start+20,authorizationExpiresAt:start+7200,expiresAt:start+7200,received:items.length,omitted:0,items})
test('news contract validates selected identity, coverage, expiry and exact canonical SOL ID',()=>{
 const b=decodeNews(payload(),'SOL',now);assert.equal(b.coinId,'solana');assert.equal(b.items.length,1);assert.ok(freshNews(b,now));assert.ok(freshNews(b,start+3600));assert.ok(!freshNews(b,start+7200));assert.throws(()=>decodeNews(payload(),'SOL',start+3600));assert.ok(!freshNews(b,start));assert.throws(()=>decodeNews(payload(),'JUP',now));assert.throws(()=>decodeNews({...payload(),coinId:'wrapped-solana'},'SOL',now));assert.throws(()=>decodeNews({...payload(),received:3},'SOL',now));assert.throws(()=>decodeNews({...payload(),expiresAt:start+3601},'SOL',now));
})
test('news allows empty results but rejects malformed items, duplicates, wrong assets and future publication',()=>{
 assert.equal(decodeNews(payload([]),'SOL',now).items.length,0);for(const i of [article({relatedCoinIds:['bitcoin']}),article({postedAt:now+10}),article({title:'\u0000'}),article({url:'javascript:alert(1)'})])assert.throws(()=>decodeNews(payload([i]),'SOL',now));assert.throws(()=>decodeNews(payload([article(),article()]),'SOL',now));
})
test('article links are HTTPS public-host-shaped URLs only, no credentials or local addresses',()=>{
 assert.equal(articleUrl('https://publisher.example/story#ref'),'https://publisher.example/story');for(const url of ['http://publisher.example','https://user:pass@publisher.example','https://127.0.0.1/a','https://[::1]/','https://localhost/','https://host.local/','https://publisher.example:8080/a','file:///tmp/a','https://publisher.example\\x'])assert.throws(()=>articleUrl(url));
})
test('headline categories are lexical and distinguish name mentions from provider tags',()=>{
 assert.equal(headlineTopic('Hylo says attack losses limited'),'Security');assert.equal(headlineTopic('Cardano vote approaches'),'Governance');assert.equal(headlineEvidence(article({title:'Cardano vote approaches'}),'SOL',[]).association,'Provider-tagged association only');assert.equal(headlineEvidence(article(),'SOL',[]).association,'Asset name/symbol appears in headline');assert.equal(headlineTopic('Unexpected headline'),'Unclassified');
})
test('possible duplicate translations are marked rather than assumed equivalent',()=>{
 const a=article(),b=article({title:'示例',url:'https://publisher.example/translation'}),other=article({url:'https://publisher.example/other',postedAt:start-6});assert.ok(headlineEvidence(a,'SOL',[a,b,other]).possibleDuplicate);assert.ok(headlineEvidence(b,'SOL',[a,b]).nonLatin);assert.ok(!headlineEvidence(other,'SOL',[a,b,other]).possibleDuplicate);
})
test('publication timing is distinct from event timing and does not infer causation',()=>{
 assert.equal(publicationRelation(start+1,start),'Published after the market window closed');assert.equal(publicationRelation(start,start),'Published within the 24h market window');assert.equal(publicationRelation(start-86400,start),'Published at or before the market window began');assert.equal(publicationRelation(start,null),'No aligned market window available');
})

test('quick-glance counts describe headlines, possible overlap, mentions and publication windows separately',()=>{
 const a=article(),b=article({title:'示例',url:'https://publisher.example/translation'}),c=article({title:'Broad market rebound',url:'https://publisher.example/market',postedAt:start+1,relatedCoinIds:['solana','raydium','bitcoin']});const brief=headlineBrief([a,b,c],'SOL',start);assert.equal(brief.mentions,1);assert.equal(brief.within,2);assert.equal(brief.after,1);assert.equal(brief.possibleDuplicates,2);assert.deepEqual(relatedSupportedAssets(c),['SOL','RAY']);assert.equal(brief.topics.reduce((n,x)=>n+x[1],0),3);
})
test('expanded lexical topics recognize tokenomics before generic launch or validator words',()=>{
 assert.equal(headlineTopic('Solana Mobile has burned 2.9 million SKR since its buy-and-burn launch'),'Tokenomics');assert.equal(headlineTopic('SKR token unlocks scheduled'),'Tokenomics');assert.equal(headlineTopic('Validator revenue funds token burns'),'Tokenomics');assert.equal(headlineTopic('Attack on token burn contract'),'Security');assert.equal(headlineTopic('Governance vote on token emissions'),'Governance')
})
test('expanded categories distinguish adoption, product, financial and integration headlines',()=>{
 for(const [title,topic] of [['Seeker phone sales rise','Adoption'],['New product launch','Product'],['Jupiter treasury revenue grows','Financial'],['Jito partners with project','Partnership / integration'],['Solana network outage','Network / infrastructure']])assert.equal(headlineTopic(title),topic)
})
test('verification prompts ask for evidence rather than assert impact or occurrence',()=>{
 assert.match(headlineInquiry('SKR burns announced'),/whether the action occurred/);assert.match(headlineInquiry('Unrelated headline'),/Read the source/);assert.match(headlineInquiry('Security attack reported'),/Check incident scope/)
})
