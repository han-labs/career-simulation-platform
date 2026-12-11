// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import AgentPreview from './AgentPreview.jsx'
vi.mock('../../../shared/api/httpClient.js',()=>({apiRequest:vi.fn()}))
beforeEach(()=>{vi.resetAllMocks();sessionStorage.clear();localStorage.clear()})
afterEach(()=>{cleanup();vi.restoreAllMocks()})
const agent={id:'a',name:'Mutable name',status:'DRAFT'},selected={id:'c1',versionNumber:1,contentHash:'hash1'}
const passage={referenceId:'K1',chunkId:'7',versionId:'v1',knowledgeBaseId:'kb',title:'Reviewed guide',text:'Exact reviewed quotation.',sourceLocator:{lineStart:1}}
function fixture(){
 const state={chats:[],runs:[],status:'SUCCEEDED',failSendOnce:false,failRead:false,excerpts:true,canSend:true,failNewOnce:false,reads:0}
 apiRequest.mockImplementation(async(path,request={})=>{
  const body=request.body?JSON.parse(request.body):null
  if(path.includes('/sources/'))return passage
  if(path.includes('/agent-executions/')){const run=state.runs.find(r=>path.includes(r.id));run.status='CANCELLED';return{...run}}
  if(path.includes('/preview-conversations?'))return{items:state.chats.filter(c=>c.status==='ACTIVE').map(c=>({...c})),nextOffset:null}
  if(path.endsWith('/preview-conversations')&&request.method==='POST'){
   let c=state.chats.find(c=>c.requestId===body.requestId)
   if(!c){c={id:`chat${state.chats.length+1}`,agentId:'a',configurationId:body.configurationId,status:'ACTIVE',epoch:0,revision:0,requestId:body.requestId,updatedAt:'2026-10-26T12:00:00Z'};state.chats.push(c)}
   if(state.failNewOnce){state.failNewOnce=false;throw new Error('New response lost')};return{...c}
  }
  const chat=state.chats.find(c=>path.includes('/'+c.id));if(!chat)throw new Error('Conversation unavailable')
  if(path.endsWith('/messages')){
   let e=state.runs.find(e=>e.requestId===body.requestId)
   if(!e){e={id:`run${state.runs.length+1}`,chatId:chat.id,epoch:chat.epoch,requestId:body.requestId,configurationId:chat.configurationId,configurationHash:'hash1',executionMode:'ADMIN_PREVIEW',inputSnapshot:{query:body.query},status:state.status,errorCode:state.status==='FAILED'?'PROVIDER_UNAVAILABLE':null,toolStepsAndSources:[{type:'ACTUAL_NATIVE_CALL',name:'kb.search',status:'SUCCEEDED',sources:[passage],privateReasoning:'PRIVATE_REASONING'}],outputSnapshot:{outcome:'ANSWER',text:`Validated answer ${state.runs.length+1}`,citations:[{referenceId:'K1',quote:passage.text}]},latencyMs:25,costStatus:'UNKNOWN',estimatedCost:null,pricingSnapshot:{private:'PRIVATE_PROVIDER_PROTOCOL'}};state.runs.push(e);chat.revision++}
   if(state.failSendOnce){state.failSendOnce=false;throw new Error('Acceptance response lost')};return{...e}
  }
  if(request.method==='DELETE'||path.endsWith('/clear')){expect(request.headers['If-Match']).toBe(String(chat.revision));expect(body).toEqual({confirmed:true});chat.epoch++;chat.revision++;if(request.method==='DELETE')chat.status='DELETED';return{...chat}}
  state.reads++;if(state.failRead)throw new Error('Transcript unavailable')
  return{conversation:{...chat},configurationVersion:chat.configurationId==='c1'?1:2,agentName:'Pinned name',greeting:'Configured hello Lan',chat:{showSourceExcerpts:state.excerpts},canSend:state.canSend,unavailableReason:state.canSend?null:'The selected model is unavailable.',turns:state.runs.filter(r=>r.chatId===chat.id&&r.epoch===chat.epoch).map((e,i)=>({sequence:i+1,execution:{...e}})),nextBefore:null}
 });return state
}
function page(props={}){const onExecution=vi.fn();const renderPage=extra=><I18nProvider initialLocale="en"><AgentPreview owner="5" agent={agent} selected={selected} hasEdits={false} onExecution={onExecution} {...props} {...extra}/></I18nProvider>;const view=render(renderPage());return{...view,onExecution,update:extra=>view.rerender(renderPage(extra))}}
const post=suffix=>apiRequest.mock.calls.filter(([path,r])=>path.endsWith(suffix)&&r?.method==='POST')
const input=value=>fireEvent.change(screen.getByLabelText('Message'),{target:{value}})
async function newChat(){fireEvent.click(screen.getByRole('button',{name:'New chat'}));await screen.findByRole('article',{name:'Configured greeting'});await waitFor(()=>expect(screen.getByLabelText('Message').disabled).toBe(false))}
it('Quick Actions fills the same Preview composer without creating an execution',async()=>{
 const state=fixture();page();await newChat();expect(screen.getByRole('region',{name:'Quick Actions'})).toBeTruthy()
 const suggestion='How many items are in the incident summary checklist in the source?'
 fireEvent.click(screen.getByText(suggestion));expect(screen.getByLabelText('Message').value).toBe(suggestion)
 expect(document.activeElement).toBe(screen.getByLabelText('Message'));expect(post('/messages')).toHaveLength(0);expect(state.runs).toHaveLength(0)
})
async function send(value='First question'){input(value);fireEvent.click(screen.getByRole('button',{name:'Send',exact:true}));await waitFor(()=>expect(screen.getByLabelText('Message').value).toBe(''));await waitFor(()=>expect(screen.getByRole('button',{name:'Send',exact:true}).disabled).toBe(true))}

it('distinguishes rejected model output from provider outage without rendering the invalid answer',async()=>{
 const state=fixture();state.status='FAILED';page();await newChat();
 const original=apiRequest.getMockImplementation();apiRequest.mockImplementation(async(path,r)=>{const result=await original(path,r);if(state.runs.length)state.runs.forEach(run=>{run.errorCode='MALFORMED_OUTPUT'});return result})
 await send();await screen.findByText('The model response did not pass validation. No answer was accepted.')
 expect(screen.queryByText('Validated answer 1')).toBeNull();expect(screen.queryByText('The provider could not complete this request.')).toBeNull()
})

it('New pins selected SAVED config, shows deterministic greeting and never dispatches a model',async()=>{const state=fixture();page({hasEdits:true});expect(screen.getByRole('button',{name:'Send'}).disabled).toBe(true);await newChat();expect(JSON.parse(post('/preview-conversations')[0][1].body)).toEqual({requestId:expect.any(String),configurationId:'c1'});expect(state.runs).toHaveLength(0);expect(screen.getByRole('article',{name:'Configured greeting'}).textContent).toContain('Configured hello Lan');expect(screen.getByText(/Unsaved changes are not used/)).toBeTruthy();expect(screen.getByText(/Chat pinned to.*v1/)).toBeTruthy()})
it('New request identity survives a lost acceptance response',async()=>{const state=fixture();state.failNewOnce=true;page();fireEvent.click(screen.getByRole('button',{name:'New chat'}));await screen.findByText('New response lost');await newChat();expect(state.chats).toHaveLength(1);expect(post('/preview-conversations')[0][1].body).toBe(post('/preview-conversations')[1][1].body)})
it('persists transcript across reload/Resume without replaying a POST and keeps pinned identity',async()=>{const state=fixture();const view=page();await newChat();await send();await screen.findByText('Validated answer 1');expect(screen.getByRole('article',{name:'Agent response'}).textContent).toContain('Pinned name');view.unmount();page();await screen.findByText('Validated answer 1');expect(post('/messages')).toHaveLength(1);expect(state.runs).toHaveLength(1);expect(sessionStorage.getItem('careersim_preview_chat_5_a')).toBe('chat1');expect(sessionStorage.getItem('careersim_preview_chat_5_a')).not.toContain('First question')})
it('New separates chats and Resume preserves the previous chat and pinned version',async()=>{fixture();const view=page();await newChat();await send();await screen.findByText('Validated answer 1');view.update({selected:{id:'c2',versionNumber:2}});fireEvent.click(screen.getByRole('button',{name:'New chat'}));await waitFor(()=>expect(sessionStorage.getItem('careersim_preview_chat_5_a')).toBe('chat2'));await waitFor(()=>expect(screen.queryByText('Validated answer 1')).toBeNull());fireEvent.click(screen.getByRole('button',{name:'History'}));fireEvent.click(await screen.findByRole('button',{name:/Resume · Chat 1 ·/}));await screen.findByText('Validated answer 1');expect(screen.getByText(/Saved configuration v2.*Chat pinned to v1/)).toBeTruthy();expect(post('/messages')).toHaveLength(1)})
it('renders right/left bubbles, citations on the exact answer, collapsed excerpts/details and no private protocol',async()=>{fixture();page();await newChat();await send();await screen.findByText('Validated answer 1');const user=screen.getByRole('article',{name:'Admin message'}),answer=screen.getByRole('article',{name:'Agent response'});expect(user.classList.contains('agent-message--user')).toBe(true);expect(answer.classList.contains('agent-message--agent')).toBe(true);expect(within(user).queryByText('Reviewed guide · K1')).toBeNull();expect(within(answer).getByText('1 sources').closest('details').open).toBe(false);fireEvent.click(within(answer).getByText('1 sources'));expect(within(answer).getByRole('button',{name:'Reviewed guide · K1'})).toBeTruthy();expect(screen.getByText('View run details').closest('details').open).toBe(false);expect(document.body.textContent).not.toContain('PRIVATE_REASONING');expect(document.body.textContent).not.toContain('PRIVATE_PROVIDER_PROTOCOL');expect(screen.queryByText('Retrieved source passages')).toBeNull()})
it('source presentation off hides excerpts while source Dialog still revalidates exact chunk',async()=>{const state=fixture();state.excerpts=false;page();await newChat();await send();await screen.findByText('Validated answer 1');expect(screen.queryByText('Supporting excerpt')).toBeNull();fireEvent.click(screen.getByText('1 sources'));fireEvent.click(screen.getByRole('button',{name:'Reviewed guide · K1'}));await screen.findByRole('dialog',{name:'Source evidence'});await waitFor(()=>expect(apiRequest).toHaveBeenCalledWith('/v2/admin/knowledge-bases/kb/sources/7'))})
it('failure is a failed turn with collapsed safe details and never a successful answer',async()=>{const state=fixture();state.status='FAILED';page();await newChat();await send();await screen.findByText('The provider could not complete this request.');expect(screen.queryByText('Validated answer 1')).toBeNull();expect(screen.getByText('Run: Failed')).toBeTruthy();expect(screen.getByText('View run details').closest('details').open).toBe(false)})
it('Clear and Delete require confirmation, use revision and retain immutable executions',async()=>{const state=fixture();page();await newChat();await send();await screen.findByText('Validated answer 1');fireEvent.click(screen.getByRole('button',{name:'History'}));fireEvent.click(screen.getByRole('button',{name:'Clear chat'}));expect(post('/clear')).toHaveLength(0);fireEvent.click(screen.getByRole('button',{name:'Cancel',exact:true}));expect(screen.getByText('Validated answer 1')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Clear chat'}));fireEvent.click(screen.getByRole('button',{name:'Confirm clear'}));await waitFor(()=>expect(screen.queryByText('Validated answer 1')).toBeNull());expect(state.runs).toHaveLength(1);expect(state.chats[0].epoch).toBe(1);expect(screen.getByRole('article',{name:'Configured greeting'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'History'}));fireEvent.click(screen.getByRole('button',{name:'Delete chat'}));fireEvent.click(screen.getByRole('button',{name:'Confirm delete'}));await screen.findByText('Start a new chat or resume a saved conversation.');expect(state.runs).toHaveLength(1);expect(state.chats[0].status).toBe('DELETED');expect(screen.getByRole('button',{name:'Send'}).disabled).toBe(true)})
it('uses exact request identity after lost send response and retains input before acceptance',async()=>{const state=fixture();state.failSendOnce=true;page();await newChat();input('Preserve query');fireEvent.click(screen.getByRole('button',{name:'Send'}));await screen.findByText('Acceptance response lost');expect(screen.getByLabelText('Message').value).toBe('Preserve query');fireEvent.click(screen.getByRole('button',{name:'Retry send'}));await screen.findByText('Validated answer 1');expect(state.runs).toHaveLength(1);expect(post('/messages')[0][1].body).toBe(post('/messages')[1][1].body)})
it('Enter submits, Shift+Enter/IME do not; empty and double-submit are prevented',async()=>{const state=fixture();page();await newChat();const textarea=screen.getByLabelText('Message');fireEvent.keyDown(textarea,{key:'Enter'});expect(post('/messages')).toHaveLength(0);input('Unicode Việt 🧪');fireEvent.keyDown(textarea,{key:'Enter',shiftKey:true});fireEvent.compositionStart(textarea);fireEvent.keyDown(textarea,{key:'Enter'});fireEvent.compositionEnd(textarea);fireEvent.keyDown(textarea,{key:'Enter',isComposing:true});expect(post('/messages')).toHaveLength(0);fireEvent.keyDown(textarea,{key:'Enter'});fireEvent.submit(textarea.closest('form'));await screen.findByText('Validated answer 1');expect(state.runs).toHaveLength(1);expect(textarea.value).toBe('')})
it('Stop targets newly accepted active run even while its transcript read is pending',async()=>{const state=fixture();page();await newChat();await send();await screen.findByText('Validated answer 1');state.status='RUNNING';const original=apiRequest.getMockImplementation();let release,block=true;apiRequest.mockImplementation((path,r)=>path.includes('/chat1?')&&state.runs.length===2&&block?new Promise(resolve=>{release=()=>resolve(original(path,r))}):original(path,r));input('Second pending');fireEvent.click(screen.getByRole('button',{name:'Send'}));await screen.findByRole('button',{name:'Stop'});await waitFor(()=>expect(screen.getByRole('button',{name:'Stop'}).disabled).toBe(false));block=false;fireEvent.click(screen.getByRole('button',{name:'Stop'}));await screen.findByText('Run: Cancelled');expect(post('/cancel')[0][0]).toBe('/v2/admin/agent-executions/run2/cancel');await act(async()=>release());expect(screen.queryByRole('button',{name:'Stop'})).toBeNull()})
it('Expand calls native showModal on the SAME dialog and restores draft, scroll and focus on Escape',async()=>{fixture();page();await newChat();input('Keep composer');const dialog=screen.getByRole('region',{name:'Admin Preview chat'}),log=screen.getByRole('log');log.scrollTop=47;fireEvent.scroll(log);const show=vi.fn(()=>dialog.setAttribute('open','')),close=vi.fn(()=>dialog.removeAttribute('open'));dialog.showModal=show;dialog.close=close;const expand=screen.getByRole('button',{name:'Expand preview'});expand.focus();fireEvent.click(expand);expect(show).toHaveBeenCalledOnce();expect(screen.getByRole('dialog',{name:'Admin Preview chat'})).toBe(dialog);expect(log.scrollTop).toBe(47);expect(screen.getByLabelText('Message').value).toBe('Keep composer');fireEvent.keyDown(dialog,{key:'Escape'});expect(screen.getByRole('region',{name:'Admin Preview chat'})).toBe(dialog);expect(document.activeElement).toBe(expand);expect(screen.getByLabelText('Message').value).toBe('Keep composer')})
it('Escape inside source Dialog does not restore the outer expanded Preview',async()=>{fixture();page();await newChat();await send();await screen.findByText('Validated answer 1');fireEvent.click(screen.getByRole('button',{name:'Expand preview'}));fireEvent.click(screen.getByText('1 sources'));fireEvent.click(screen.getByRole('button',{name:'Reviewed guide · K1'}));const source=await screen.findByRole('dialog',{name:'Source evidence'});fireEvent.keyDown(source,{key:'Escape'});expect(screen.queryByRole('dialog',{name:'Source evidence'})).toBeNull();expect(screen.getByRole('dialog',{name:'Admin Preview chat'})).toBeTruthy()})
it('unavailable model disables Send but New and configuration editing remain possible',async()=>{const state=fixture();state.canSend=false;page();fireEvent.click(screen.getByRole('button',{name:'New chat'}));await screen.findByText('The selected model is unavailable.');expect(screen.getByRole('button',{name:'Send'}).disabled).toBe(true);expect(screen.getByRole('button',{name:'New chat'}).disabled).toBe(false)})
it('read error has Retry and cannot display a stale transcript as valid',async()=>{const state=fixture();page();await newChat();await send();await screen.findByText('Validated answer 1');state.failRead=true;await act(async()=>fireEvent.focus(window));await screen.findByText('Transcript unavailable');expect(screen.queryByText('Validated answer 1')).toBeNull();expect(post('/messages')).toHaveLength(1);state.failRead=false;fireEvent.click(screen.getByRole('button',{name:'Retry'}));await screen.findByText('Validated answer 1');expect(post('/messages')).toHaveLength(1)})

it('keeps History hidden until opened, uses compact controls and has no permanent Resume selector',async()=>{
 fixture();page();await newChat();expect(screen.queryByRole('dialog',{name:'Preview conversation history'})).toBeNull();expect(screen.queryByLabelText('Resume conversation')).toBeNull();const history=screen.getByRole('button',{name:'History'});expect(history.textContent).toBe('');expect(history.querySelector('svg')).toBeTruthy();fireEvent.click(history);const drawer=await screen.findByRole('dialog',{name:'Preview conversation history'});expect(within(drawer).getByRole('button',{name:'Delete chat'})).toBeTruthy();fireEvent.keyDown(drawer,{key:'Escape'});expect(screen.queryByRole('dialog',{name:'Preview conversation history'})).toBeNull();expect(document.activeElement).toBe(history)
})
it('restores unsent Preview drafts without executing and never carries a draft into New chat',async()=>{
 fixture();const view=page();await newChat();input('Bản nháp Admin chưa gửi');view.unmount();page();await screen.findByRole('article',{name:'Configured greeting'});expect(screen.getByLabelText('Message').value).toBe('Bản nháp Admin chưa gửi');expect(post('/messages')).toHaveLength(0);await newChat();expect(screen.getByLabelText('Message').value).toBe('');fireEvent.click(screen.getByRole('button',{name:'History'}));fireEvent.click(await screen.findByRole('button',{name:/Resume · Chat 1 ·/}));await waitFor(()=>expect(screen.getByLabelText('Message').value).toBe('Bản nháp Admin chưa gửi'));expect(post('/messages')).toHaveLength(0)
})
it('anchors an Admin turn once and keeps the viewport locked through polling and completion without Student calls',async()=>{
 const state=fixture();state.status='RUNNING';let end=1000;const rect=Element.prototype.getBoundingClientRect
 vi.spyOn(Element.prototype,'getBoundingClientRect').mockImplementation(function(){const viewport=this.closest('.agent-chat-messages');if(this.classList.contains('agent-chat-messages'))return {top:100};if(viewport&&this.hasAttribute('data-chat-anchor'))return {top:100+900-viewport.scrollTop};if(viewport&&this.classList.contains('chat-viewport-tail'))return {top:100+end-viewport.scrollTop};return rect.call(this)})
 page();await newChat();const viewport=screen.getByRole('log');Object.defineProperties(viewport,{clientHeight:{value:300,configurable:true},scrollHeight:{get:()=>end+parseFloat(viewport.querySelector('.chat-viewport-tail').style.height||0)+32,configurable:true}})
 input('Pending Admin question');fireEvent.click(screen.getByRole('button',{name:'Send',exact:true}));await screen.findByText('Pending Admin question');expect(viewport.scrollTop).toBe(880);await screen.findByRole('button',{name:'Stop'});end=1500;state.runs[0].status='SUCCEEDED';await act(()=>fireEvent.focus(window));await screen.findByText('Validated answer 1');expect(viewport.scrollTop).toBe(880);expect(post('/messages')).toHaveLength(1);expect(apiRequest.mock.calls.some(([path])=>path.includes('/v2/agent-sessions')||path.startsWith('/v2/agents/'))).toBe(false)
})

it('distinguishes an execution limit from provider quota failure without retrying automatically', async()=>{
 const state=fixture();state.status='FAILED';const original=apiRequest.getMockImplementation();
 apiRequest.mockImplementation(async(path,request)=>{const result=await original(path,request);if(result?.turns)result.turns.forEach(turn=>{turn.execution.errorCode='ITERATION_LIMIT'});return result});
 page();await newChat();await send();
 await screen.findByText('This run reached its execution limit. Check the saved configuration or ask a more focused question. Start a new preview after saving any changes.');
 expect(screen.queryByText('The provider could not complete this request.')).toBeNull();
 expect(post('/messages')).toHaveLength(1);expect(screen.getByText('View run details').closest('details').open).toBe(false);
});

 it('warns when a resumed chat keeps older limits until a new chat pins the selected version',async()=>{
 const state=fixture();const view=page();await newChat();view.update({selected:{id:'c2',versionNumber:2,contentHash:'hash2'}});
 await screen.findByText(/This chat uses a different saved version/);
 expect(state.chats[0].configurationId).toBe('c1');expect(post('/messages')).toHaveLength(0);
 await newChat();expect(state.chats[1].configurationId).toBe('c2');
 expect(screen.queryByText(/This chat uses a different saved version/)).toBeNull();
});

it('allows immediate typing & sending without an existing chat and auto-creates a new preview chat for the latest selected version',async()=>{
 const state=fixture();const view=page();
 await waitFor(()=>expect(screen.getByLabelText('Message').disabled).toBe(false));
 expect(screen.getByRole('button',{name:'Start preview chat'})).toBeTruthy();
 await send('Instant first question');
 await screen.findByText('Validated answer 1');
 expect(state.chats).toHaveLength(1);
 expect(state.chats[0].configurationId).toBe('c1');

 view.update({selected:{id:'c2',versionNumber:2,contentHash:'hash2'}});
 await screen.findByRole('button',{name:'Start preview for v2'});
 expect(screen.getByLabelText('Message').disabled).toBe(false);
 await send('Question on v2');
 await screen.findByText('Validated answer 2');
 expect(state.chats).toHaveLength(2);
 expect(state.chats[1].configurationId).toBe('c2');
});
