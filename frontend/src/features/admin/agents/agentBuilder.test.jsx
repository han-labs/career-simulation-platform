// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { draftKey } from '../../../shared/api/coreApi.js'
import AgentBuilderPage from './AgentBuilderPage.jsx'
import { emptyConfiguration, validateConfiguration } from './agentConfiguration.js'
vi.mock('../../../shared/api/httpClient.js',()=>({apiRequest:vi.fn()}))
beforeEach(()=>{vi.resetAllMocks();localStorage.clear();sessionStorage.clear()})
afterEach(()=>{cleanup();vi.restoreAllMocks()})
const options={models:[{key:'gemini/allowed',provider:'gemini',model:'allowed',available:true},{key:'openai/allowed',provider:'openai',model:'allowed',available:false}],tools:['kb.search','assessment.lookup','simulation.explore','simulation.myEvidence'].map(code=>({code})),promptTemplateRef:'existing-template@hash',defaultToolPolicy:{enabled:[],maxRounds:2,maxToolCalls:8,topK:5,timeoutSeconds:30},defaultMemoryPolicy:{enabled:false},defaultOutputPolicy:{schemaVersion:1,grounding:'KB_ONLY',maxCharacters:4000}}
const bases=[{id:'kb-a',name:'Reviewed guide',status:'ACTIVE'},{id:'kb-b',name:'Other guide',status:'ACTIVE'}]
function fixture(){
 const state={owner:'5',agents:['a','b'].map(id=>({id,name:`Agent ${id.toUpperCase()}`,purpose:'Career exploration',status:'DRAFT',revision:1,publishedConfigurationId:null})),versions:{},failSave:false}
 for(const a of state.agents)state.versions[a.id]=[{...emptyConfiguration(options),experienceConfig:null,id:`${a.id}-v1`,agentId:a.id,versionNumber:1,contentHash:`${a.id}-hash1`,status:'SAVED',promptTemplate:`Original instructions ${a.id}`}]
 apiRequest.mockImplementation(async(path,request={})=>{
  if(path==='/v2/me')return{id:state.owner,role:'ADMIN'}
  if(path==='/v2/admin/agent-platform/options')return options
  if(path==='/v2/admin/knowledge-bases')return bases
  if(path==='/v2/admin/agents'){
   if(!request.method)return structuredClone(state.agents)
   const a={...JSON.parse(request.body),id:'c',status:'DRAFT',revision:0};state.agents.push(a);state.versions.c=[];return{...a}
  }
  const a=state.agents.find(a=>path.startsWith(`/v2/admin/agents/${a.id}`));if(!a)throw new Error(`Unexpected route ${path}`)
  if(path.includes('/preview-conversations?'))return{items:[],nextOffset:null}
  if(path==='/v2/admin/agent-role-bindings')return[{role:'STUDENT',agentId:null,agentName:null,revision:0},{role:'ENTERPRISE',agentId:null,agentName:null,revision:0}]
  if(path.endsWith('/assignments'))return[]
  if(path.endsWith('/publication-readiness')){const c=state.versions[a.id].find(c=>path.includes('/'+c.id+'/'));return{configurationId:c.id,configurationHash:c.contentHash,agentRevision:a.revision,configurationStatus:c.status,agentEditable:true,knowledgeAvailable:true,previewSucceeded:false,publishable:false}}
  if(path.endsWith('/configurations')){
   if(!request.method)return structuredClone(state.versions[a.id])
   if(state.failSave||request.headers['If-Match']!==String(a.revision))throw Object.assign(new Error('Conflict'),{status:409})
   const body=JSON.parse(request.body),n=state.versions[a.id].length+1,c={...body,id:`${a.id}-v${n}`,agentId:a.id,versionNumber:n,contentHash:`${a.id}-hash${n}`,status:'SAVED'}
   state.versions[a.id]=[c,...state.versions[a.id]];a.revision++;a.name=body.experienceConfig.name;a.purpose=body.experienceConfig.description;return c
  }
  if(request.method==='DELETE'){a.status='ARCHIVED';a.revision++;return{...a}}
  return{...a}
 });return state
}
const page=(url='/admin/agents?agent=a',locale='en')=>render(<I18nProvider initialLocale={locale}><MemoryRouter initialEntries={[url]}><AgentBuilderPage/></MemoryRouter></I18nProvider>)
const loaded=()=>screen.findByLabelText('System instructions / personality')
const input=(label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value:String(value)}})
function tab(name){fireEvent.click(screen.getByRole('tab',{name,exact:true}))}
const posts=suffix=>apiRequest.mock.calls.filter(([path,request])=>path.endsWith(suffix)&&request?.method==='POST')
const save=()=>fireEvent.click(screen.getByRole('button',{name:'Save changes'}))
const saved=()=>screen.findByText('A new immutable version was saved. Nothing was published or activated; no provider was called.')
function advanced(){tab('Chat');const d=screen.getByText('Advanced execution limits').closest('details');if(!d.open)fireEvent.click(d.querySelector('summary'))}

function addVariable(key,value){fireEvent.click(screen.getByRole('button',{name:'+ Add variable'}));const n=screen.getAllByLabelText(/^Key /).length;input('Key '+n,key);input('Value '+n,value)}
it('adds the same model ID with an independent key and saves its position', async () => {
 fixture()
 const original=apiRequest.getMockImplementation()
 const duplicate={key:'gemini/managed-other',provider:'gemini',model:'allowed',managed:true,available:true}
 apiRequest.mockImplementation((path,request)=>path.endsWith('/models') ? Promise.resolve(duplicate) : original(path,request))
 page();await loaded()
 fireEvent.click(screen.getByRole('button',{name:'Add model'}))
 input('Model ID','allowed'); input('API key','separate-fixture-key')
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Save',exact:true}))
 await screen.findByRole('button',{name:'Test fallback model 1'})
 expect(posts('/configurations')).toHaveLength(0)
 save();await saved()
 expect(JSON.parse(posts('/configurations').at(-1)[1].body).experienceConfig.fallbackModelKeys).toEqual([duplicate.key])
 fireEvent.click(screen.getByRole('button',{name:'Remove fallback 1'}))
 expect(screen.queryByRole('button',{name:'Test fallback model 1'})).toBeNull()
})
it('recovers a legacy draft with repeated connections while keeping same-name independent credentials', async () => {
 const state = fixture()
 const savedVersion = state.versions.a[0]
 const independent = { ...options.models[0], key: 'gemini/managed-other', managed: true }
 const original = apiRequest.getMockImplementation()
 apiRequest.mockImplementation((path, request) => path.endsWith('/options')
   ? Promise.resolve({ ...options, models: [...options.models, independent] })
   : original(path, request))
 const draft = emptyConfiguration(options)
 draft.promptTemplate = 'Keep draft instructions.'
 draft.experienceConfig = { ...draft.experienceConfig, name: 'Agent A', description: 'Career exploration',
   fallbackModelKeys: [draft.modelKey, independent.key, independent.key] }
 localStorage.setItem(draftKey(state.owner, 'agent-config', 'a'), JSON.stringify({
   dirty: true, configurationId: savedVersion.id, baseRevision: 1, draft,
 }))
 page()
 expect((await loaded()).value).toBe('Keep draft instructions.')
 expect(screen.getAllByText(independent.model)).toHaveLength(2)
 expect(screen.queryByRole('button', { name: 'Test fallback model 2' })).toBeNull()
 save()
 await saved()
 expect(JSON.parse(posts('/configurations')[0][1].body).experienceConfig.fallbackModelKeys).toEqual([independent.key])
})

it('reports the provider 5xx on the tested row without rejecting the saved configuration', async () => {
 fixture()
 const original = apiRequest.getMockImplementation()
 apiRequest.mockImplementation((path, request) => path.endsWith('/models/test')
   ? Promise.resolve({ connected: false, status: 'PROVIDER_HTTP_UNAVAILABLE', elapsedMs: 25 })
   : original(path, request))
 page(); await loaded()
 fireEvent.click(screen.getByRole('button', { name: 'Test model' }))
 expect((await screen.findByText(/temporarily unavailable \(5xx\)/)).closest('.agent-model-row')).toBeTruthy()
 expect(posts('/configurations')).toHaveLength(0)
})
it('uses linked card titles and explicit Open with separate Archive and a header Create modal',async()=>{fixture();page('/admin/agents');const main=await screen.findByRole('link',{name:'Agent A · DRAFT'});expect(main.closest('.agent-collection')).toBeTruthy();expect(screen.getByRole('link',{name:'Open: Agent A'}).getAttribute('href')).toContain('agent=a');expect(screen.getByRole('button',{name:'Archive Agent: Agent A'}).closest('a')).toBeNull();expect(screen.getByRole('button',{name:'Create Agent',exact:true}).closest('header')).toBeTruthy();main.focus();expect(document.activeElement).toBe(main)})
it('validates Create then creates identity only, without provider/publication/assignment',async()=>{const state=fixture();page('/admin/agents');fireEvent.click(await screen.findByRole('button',{name:'Create Agent',exact:true}));fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Create Agent',exact:true}));expect(screen.getByText('Enter an Agent name.')).toBeTruthy();expect(document.activeElement).toBe(screen.getByLabelText('Name'));input('Name','New guide');input('Description / purpose','Explore safely');fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Create Agent',exact:true}));await loaded();expect(state.versions.c).toEqual([]);expect(posts('/configurations')).toHaveLength(0);expect(posts('/publish')).toHaveLength(0);expect(posts('/assignments')).toHaveLength(0)})
it('prepares a Jobi configuration without saving, publishing, granting knowledge or calling a provider', async () => {
  const state = fixture()
  page('/admin/agents')
  fireEvent.click(await screen.findByRole('button', { name: 'Create Agent', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Use Jobi setup' }))
  expect(screen.getByLabelText('Name').value).toBe('Jobi')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create Agent', exact: true }))
  const instructions = (await loaded()).value
  expect(instructions).toContain('You are Jobi')
  expect(instructions).toContain('simulation.explore')
  expect(instructions).toContain('scope PERSONAL')
  expect(state.versions.c).toEqual([])
  expect(posts('/configurations')).toHaveLength(0)
  expect(posts('/publish')).toHaveLength(0)
  expect(posts('/test')).toHaveLength(0)
  save()
  await saved()
  const body = JSON.parse(posts('/configurations')[0][1].body)
  expect(body.modelKey).toBe('gemini/allowed')
  expect(body.toolPolicy.enabled).toEqual(['assessment.lookup', 'simulation.explore', 'simulation.myEvidence'])
  expect(body.knowledgeBaseIds).toEqual([])
  expect(body.experienceConfig).toMatchObject({ name: 'Jobi', language: 'auto' })
})
it('tests each saved fallback independently and clears the result on replacement', async () => {
 const state=fixture()
 const secondary={key:'gemini/secondary',provider:'gemini',model:'secondary',available:true}
 const tertiary={key:'gemini/managed-tertiary',provider:'gemini',model:'tertiary',available:true,managed:true}
 state.versions.a[0].experienceConfig={...emptyConfiguration(options).experienceConfig,fallbackModelKeys:[secondary.key]}
 const original=apiRequest.getMockImplementation()
 apiRequest.mockImplementation((path,request)=>{
   if(path.endsWith('/options'))return Promise.resolve({...options,models:[...options.models,secondary]})
   if(path.endsWith('/models/test'))return Promise.resolve({connected:true,status:'CONNECTED',elapsedMs:25})
   if(path.endsWith('/models'))return Promise.resolve(tertiary)
   return original(path,request)
 })
 page();await loaded()
 fireEvent.click(screen.getByRole('button',{name:'Test fallback model 1'}))
 await screen.findByText('Model responded. 25 ms')
 expect(posts('/models/test').map(([,request])=>JSON.parse(request.body))).toEqual([{modelKey:secondary.key}])
 fireEvent.click(screen.getByRole('button',{name:'Edit connection · Fallback model 1'}))
 input('Model ID','tertiary');input('API key','test-fixture-value')
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Save',exact:true}))
 await screen.findByText('tertiary')
 expect(screen.queryByText('Model responded. 25 ms')).toBeNull()
 expect(posts('/configurations')).toHaveLength(0)
})

it('Create Cancel and Escape restore focus without mutation',async()=>{fixture();page('/admin/agents');const trigger=await screen.findByRole('button',{name:'Create Agent',exact:true});trigger.focus();fireEvent.click(trigger);input('Name','Discard me');fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();expect(document.activeElement).toBe(trigger);expect(posts('/agents')).toHaveLength(0);fireEvent.click(trigger);expect(screen.getByLabelText('Name').value).toBe('')})
it('keeps Create failure and retry inside its dialog',async()=>{fixture();const original=apiRequest.getMockImplementation();let fail=true;apiRequest.mockImplementation((path,request)=>path==='/v2/admin/agents'&&request?.method==='POST'&&fail?Promise.reject(new Error('Creation unavailable')):original(path,request));page('/admin/agents');fireEvent.click(await screen.findByRole('button',{name:'Create Agent',exact:true}));input('Name','Retry');input('Description / purpose','Purpose');fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Create Agent',exact:true}));await screen.findByText('Creation unavailable');expect(screen.getByLabelText('Name').value).toBe('Retry');fail=false;fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Create Agent',exact:true}));await loaded();expect(screen.queryByRole('dialog')).toBeNull()})
it('provides keyboard-accessible tabs and a shared same-instance Preview',async()=>{fixture();page();await loaded();expect(screen.getAllByRole('tab').map(n=>n.textContent)).toEqual(['Brain','Chat','Voice','Integrations','Variables','Publish']);const preview=screen.getByRole('region',{name:'Admin Preview chat'});for(const name of ['Chat','Integrations','Variables','Brain']){tab(name);expect(screen.getByRole('region',{name:'Admin Preview chat'})).toBe(preview)}const brain=screen.getByRole('tab',{name:'Brain'});brain.focus();fireEvent.keyDown(brain,{key:'ArrowRight'});expect(document.activeElement).toBe(screen.getByRole('tab',{name:'Chat',exact:true}))})
it('matches continuous Brain field order with full-width Name and Description',async()=>{fixture();page();await loaded();expect([...screen.getByRole('tabpanel',{name:'Brain'}).querySelectorAll('.cs-field-label > label')].map(n=>n.textContent.replace(' *',''))).toEqual(['Name','Description','Audience','Language','System instructions / personality','Opening greeting','Timezone (IANA)']);expect(screen.queryByLabelText('Reasoning')).toBeNull();expect(screen.queryByRole('button',{name:'Save Agent metadata'})).toBeNull()})
it('Save is one atomic config request including identity and every real v2 field',async()=>{const state=fixture();page();await loaded();input('Name','Updated guide');input('Description','Updated purpose');input('Audience','business');input('Language','bilingual');input('Opening greeting','Welcome {{name}}');input('Timezone (IANA)','UTC');input('System instructions / personality','Help {{name}} explore.');tab('Variables');addVariable('name','Lan Nguyễn 🧪');tab('Chat');fireEvent.click(screen.getByLabelText('Include same-chat history'));input('Response style','detailed');save();await saved();const body=JSON.parse(posts('/configurations')[0][1].body);expect(body.experienceConfig).toEqual({schemaVersion:2,name:'Updated guide',description:'Updated purpose',audience:'business',language:'bilingual',greeting:'Welcome {{name}}',timezone:'UTC',variables:[{key:'name',value:'Lan Nguyễn 🧪'}],chat:{includeHistory:false,maxTurns:6,showSourceExcerpts:true,responseStyle:'detailed'}});expect(apiRequest.mock.calls.some(([,r])=>r?.method==='PATCH')).toBe(false);expect(posts('/configurations')[0][1].headers['If-Match']).toBe('1');expect(state.agents[0].name).toBe('Updated guide');expect(state.versions.a[1].experienceConfig).toBeNull();expect(posts('/messages')).toHaveLength(0);expect(posts('/publish')).toHaveLength(0)})
it('configuration failure preserves identity and draft, never reports partial identity success',async()=>{const state=fixture();state.failSave=true;page();await loaded();input('Name','Unsaved identity');input('System instructions / personality','Unsaved config');save();await screen.findByText(/This Agent has changed/);expect(state.agents[0].name).toBe('Agent A');expect(screen.getByLabelText('Name').value).toBe('Unsaved identity');expect(screen.getByLabelText('System instructions / personality').value).toBe('Unsaved config');expect(screen.queryByText(/Agent information was saved/)).toBeNull();expect(apiRequest.mock.calls.some(([,r])=>r?.method==='PATCH')).toBe(false)})
it('restores atomic identity/config draft after reload and retries with the original revision',async()=>{fixture();const view=page();await loaded();input('Name','Preserved name');input('System instructions / personality','Preserved instructions');view.unmount();page();await screen.findByDisplayValue('Preserved name');expect(screen.getByLabelText('System instructions / personality').value).toBe('Preserved instructions');save();await saved();expect(posts('/configurations')[0][1].headers['If-Match']).toBe('1')})
it('preserves conflict until explicit Reload, without overwriting input',async()=>{const state=fixture();page();await loaded();input('System instructions / personality','Keep this draft');state.agents[0].revision=9;save();await screen.findByText(/This Agent has changed/);expect(screen.getByRole('button',{name:'Save changes'}).disabled).toBe(true);fireEvent.click(screen.getAllByRole('button',{name:'Reload latest Agent'}).at(-1));await screen.findByText('Latest Agent revision loaded. Your unsaved input is preserved.');expect(screen.getByLabelText('System instructions / personality').value).toBe('Keep this draft');save();await saved();expect(posts('/configurations').at(-1)[1].headers['If-Match']).toBe('9')})
it('Discard confirms and restores pinned config and identity',async()=>{fixture();page();await loaded();input('Name','Draft');input('System instructions / personality','Draft');fireEvent.click(screen.getByRole('button',{name:'Discard unsaved changes'}));fireEvent.click(screen.getAllByRole('button',{name:'Keep editing'}).at(-1));expect(screen.getByLabelText('Name').value).toBe('Draft');fireEvent.click(screen.getByRole('button',{name:'Discard unsaved changes'}));fireEvent.click(screen.getByRole('button',{name:'Discard and restore'}));expect(screen.getByLabelText('Name').value).toBe('Agent A');expect(screen.getByLabelText('System instructions / personality').value).toBe('Original instructions a')})
it('prevents duplicate Save while accepted request is pending',async()=>{fixture();const original=apiRequest.getMockImplementation();let release;apiRequest.mockImplementation((path,r)=>path.endsWith('/configurations')&&r?.method==='POST'?new Promise(resolve=>{release=()=>resolve(original(path,r))}):original(path,r));page();await loaded();input('Name','Exactly once');const form=screen.getByRole('button',{name:'Save changes'}).closest('form');fireEvent.submit(form);fireEvent.submit(form);expect(posts('/configurations')).toHaveLength(1);await act(async()=>release());await saved()})
it('isolates drafts across Agent/account and ignores late Save response',async()=>{const state=fixture();const original=apiRequest.getMockImplementation();let release;apiRequest.mockImplementation((path,r)=>path==='/v2/admin/agents/a/configurations'&&r?.method==='POST'?new Promise(resolve=>{release=()=>resolve(original(path,r))}):original(path,r));page();await loaded();input('Name','Private A draft');save();fireEvent.click(screen.getByRole('link',{name:'All Agents'}));fireEvent.click(await screen.findByRole('link',{name:'Agent B · DRAFT'}));await screen.findByDisplayValue('Original instructions b');await act(async()=>release());expect(screen.getByLabelText('Name').value).toBe('Agent B');expect(screen.getByLabelText('System instructions / personality').value).toBe('Original instructions b');expect(JSON.parse(localStorage.getItem(draftKey(state.owner,'agent-config','a'))).draft.experienceConfig.name).toBe('Private A draft')})
it('maps existing runtime/grounding controls without granting tools implicitly',async()=>{fixture();page();await loaded();advanced();for(const [label,value]of[['Model rounds',4],['Maximum tool calls',3],['Maximum retrieved passages',8],['Execution timeout (seconds)',45],['Maximum answer characters',1200]])input(label,value);input('Grounding policy','GENERAL_ALLOWED');fireEvent.click(screen.getByLabelText('Enable bounded Student context'));tab('Integrations');fireEvent.click(screen.getByLabelText('simulation.explore'));save();await saved();const body=JSON.parse(posts('/configurations')[0][1].body);expect(body.toolPolicy).toEqual({enabled:['simulation.explore'],maxRounds:4,maxToolCalls:3,topK:8,timeoutSeconds:45});expect(body.memoryPolicy).toEqual({enabled:true});expect(body.outputPolicy).toEqual({schemaVersion:1,grounding:'GENERAL_ALLOWED',maxCharacters:1200});expect(body.knowledgeBaseIds).toEqual([])})
it('keeps advanced limits collapsed and warns when one round cannot use tools',async()=>{fixture();page();await loaded();tab('Integrations');fireEvent.click(screen.getByLabelText('kb.search'));tab('Chat');expect(screen.getByText('Advanced execution limits').closest('details').open).toBe(false);advanced();input('Model rounds',1);expect(screen.getByText(/With rounds set to 1/)).toBeTruthy();input('Maximum tool calls',0);save();expect(screen.getByLabelText('Maximum tool calls').getAttribute('aria-invalid')).toBe('true');expect(posts('/configurations')).toHaveLength(0)})
it('focuses invalid chat field when Save starts from Brain and preserves its value',async()=>{fixture();page();await loaded();tab('Chat');input('Maximum retrieved passages',11);tab('Brain');save();expect(screen.getByRole('tab',{name:'Chat',exact:true}).getAttribute('aria-selected')).toBe('true');expect(document.activeElement).toBe(screen.getByLabelText('Maximum retrieved passages'));expect(screen.getByLabelText('Maximum retrieved passages').value).toBe('11');expect(posts('/configurations')).toHaveLength(0)})
it.each([['Timezone (IANA)','Invalid/Zone'],['System instructions / personality','Unknown {{secret}}'],['Opening greeting','Hi {{other}}']])('rejects invalid %s before Save',async(label,value)=>{fixture();page();await loaded();input(label,value);save();expect(posts('/configurations')).toHaveLength(0);expect(screen.getByRole('alert').textContent).toContain('Complete the required')})
it('Variables reject nested values and preserve bounded same-chat history',async()=>{fixture();page();await loaded();tab('Variables');addVariable('name','{{nested}}');save();expect(screen.getByLabelText('Value 1').getAttribute('aria-invalid')).toBe('true');expect(posts('/configurations')).toHaveLength(0);input('Value 1','Unicode Việt 🧪');tab('Chat');input('Previous turns',7);save();expect(posts('/configurations')).toHaveLength(0);input('Previous turns',3);fireEvent.click(screen.getByLabelText('Show source excerpts'));save();await saved();expect(JSON.parse(posts('/configurations')[0][1].body).experienceConfig.chat).toMatchObject({maxTurns:3,showSourceExcerpts:false})})
it('KB picker search/Cancel/Apply preserves grants without auto-enabling or saving tools',async()=>{fixture();page();await loaded();tab('Integrations');fireEvent.click(screen.getByRole('button',{name:'Manage knowledge bases'}));input('Search knowledge bases','reviewed');expect(screen.queryByRole('checkbox',{name:/Other guide/})).toBeNull();fireEvent.click(screen.getByRole('checkbox',{name:/Reviewed guide/}));fireEvent.click(screen.getByRole('button',{name:'Cancel',exact:true}));expect(screen.getByText('0 / 10 · selected')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Manage knowledge bases'}));expect(screen.getByRole('checkbox',{name:/Reviewed guide/}).checked).toBe(false);fireEvent.click(screen.getByRole('checkbox',{name:/Reviewed guide/}));fireEvent.click(screen.getByRole('button',{name:'Apply',exact:true}));expect(screen.getByText('1 / 10 · selected')).toBeTruthy();expect(screen.getByLabelText('kb.search').checked).toBe(false);expect(posts('/configurations')).toHaveLength(0)})
it('preserves unavailable selected grants for deliberate removal',async()=>{const state=fixture();state.versions.a[0].knowledgeBaseIds=['removed-kb'];page();await loaded();tab('Integrations');fireEvent.click(screen.getByRole('button',{name:'Manage knowledge bases'}));const checkbox=screen.getByRole('checkbox',{name:/removed-kb/});expect(checkbox.checked).toBe(true);expect(checkbox.disabled).toBe(false);fireEvent.click(checkbox);fireEvent.click(screen.getByRole('button',{name:'Apply',exact:true}));expect(screen.getByText('0 / 10 · selected')).toBeTruthy();expect(state.versions.a[0].knowledgeBaseIds).toEqual(['removed-kb'])})
it('Archive is confirmed, revision guarded and retains versions',async()=>{const state=fixture();page('/admin/agents');fireEvent.click(await screen.findByRole('button',{name:'Archive Agent: Agent A'}));fireEvent.click(screen.getByRole('button',{name:'Cancel',exact:true}));expect(apiRequest.mock.calls.some(([,r])=>r?.method==='DELETE')).toBe(false);fireEvent.click(screen.getByRole('button',{name:'Archive Agent: Agent A'}));fireEvent.click(screen.getByRole('button',{name:'Confirm archive'}));await screen.findByRole('link',{name:'Agent A · ARCHIVED'});expect(apiRequest.mock.calls.find(([,r])=>r?.method==='DELETE')[1].headers['If-Match']).toBe('1');expect(state.versions.a).toHaveLength(1)})
it('opens version details on demand and preserves form state across responsive panes', async () => {
 fixture(); page(); await loaded()
 expect(screen.queryByRole('dialog')).toBeNull()
 const details = screen.getByRole('button', { name: 'Version details' })
 details.focus()
 fireEvent.click(details)
 const dialog = screen.getByRole('dialog', { name: 'Version details' })
 expect(within(dialog).getByText('a-hash1')).toBeTruthy()
 fireEvent.keyDown(dialog, { key: 'Escape' })
 expect(document.activeElement).toBe(details)
 input('Name', 'Keep responsive draft')
 const preview = screen.getByRole('region', { name: 'Admin Preview chat' })
 const views = within(screen.getByRole('group', { name: 'Agent workspace view' }))
 for (const name of ['Preview', 'Configuration']) fireEvent.click(views.getByRole('button', { name, exact: true }))
 expect(screen.getByLabelText('Name').value).toBe('Keep responsive draft')
 expect(screen.getByRole('region', { name: 'Admin Preview chat' })).toBe(preview)
})
it('renders Vietnamese labels for real Brain and Variables fields',async()=>{fixture();page('/admin/agents?agent=a','vi');await screen.findByLabelText('Chỉ dẫn hệ thống / tính cách');expect(screen.getByLabelText('Đối tượng')).toBeTruthy();expect(screen.getByLabelText('Ngôn ngữ')).toBeTruthy();fireEvent.click(screen.getByRole('tab',{name:'Biến'}));expect(screen.getByRole('button',{name:'+ Thêm biến'})).toBeTruthy()})
it.each([['topK',0],['topK',11],['timeoutSeconds',61],['maxRounds',5]])('validates server policy bounds %s=%s',(key,value)=>{const draft=emptyConfiguration(options);draft.promptTemplate='Instructions';draft.toolPolicy[key]=value;expect(validateConfiguration(draft,options,bases)[key]).toBeTruthy()})
it('does not infer grants from selected KBs or silently replace unavailable grants',()=>{const draft=emptyConfiguration(options);draft.promptTemplate='Instructions';draft.knowledgeBaseIds=['missing'];expect(validateConfiguration(draft,options,bases).knowledgeBaseIds).toBeTruthy();expect(draft.toolPolicy.enabled).toEqual([]);expect(draft.knowledgeBaseIds).toEqual(['missing'])})

it('dynamic variables support add, rename, edit, remove and persist only the bounded collection',async()=>{fixture();page();await loaded();tab('Variables');addVariable('name','Gia Han');addVariable('school','HCMUTE');addVariable('tone','friendly');input('Key 3','style');input('Value 3','Unicode Việt 🧪');fireEvent.click(screen.getByRole('button',{name:'Remove variable 2'}));save();await saved();expect(JSON.parse(posts('/configurations')[0][1].body).experienceConfig.variables).toEqual([{key:'name',value:'Gia Han'},{key:'style',value:'Unicode Việt 🧪'}])})
it('dynamic variables reject duplicate/invalid keys and unknown placeholders',async()=>{fixture();page();await loaded();tab('Variables');addVariable('name','First');addVariable('name','Second');save();expect(posts('/configurations')).toHaveLength(0);expect(screen.getByText('Use up to 20 unique safe variable keys (1–40 characters).')).toBeTruthy();input('Key 2','1bad');save();expect(posts('/configurations')).toHaveLength(0);input('Key 2','school');tab('Brain');input('Opening greeting','Hello {{unknown}}');save();expect(posts('/configurations')).toHaveLength(0);expect(screen.getByRole('alert').textContent).toContain('Complete the required')})
it('Add variable stops at 20 and bounded lengths are explicit in each control',async()=>{const state=fixture();state.versions.a[0].experienceConfig={...emptyConfiguration(options).experienceConfig,name:'Agent A',description:'Career exploration',variables:Array.from({length:19},(_,i)=>({key:'v'+i,value:'plain'}))};page();await loaded();tab('Variables');expect(screen.getByLabelText('Key 19')).toBeTruthy();const add=screen.getByRole('button',{name:'+ Add variable'});fireEvent.click(add);expect(screen.getByLabelText('Key 20')).toBeTruthy();expect(screen.getByRole('button',{name:'+ Add variable'}).disabled).toBe(true);expect(screen.getByLabelText('Key 1').maxLength).toBe(40);expect(screen.getByLabelText('Value 1').maxLength).toBe(500);fireEvent.click(screen.getByRole('button',{name:'Remove variable 20'}));expect(screen.getByRole('button',{name:'+ Add variable'}).disabled).toBe(false)})

it('explains per-request budgets and saved chat limits without altering configuration',async()=>{
 fixture();page();await loaded();advanced();
 expect(screen.getByText('Model rounds limit one request, not the number of chat messages. One round is reserved for the final answer. Save changes and start a new preview to use the revised limits; existing chats keep their saved version.')).toBeTruthy();
 expect(posts('/configurations')).toHaveLength(0);
});

it('tests and saves a model key without retaining the key in the Agent draft', async () => {
  const state = fixture()
  const original = apiRequest.getMockImplementation()
  const root = '/v2/admin/agent-platform/models'
  const managed = { key: 'openai/managed-fixture', provider: 'openai', model: 'fixture-v2', available: true, managed: true }
  apiRequest.mockImplementation((path, options) => {
    if (path === root + '/test') return Promise.resolve({ connected: true, elapsedMs: 17 })
    if (path === root) return Promise.resolve(managed)
    return original(path, options)
  })
  page()
  await loaded()
  fireEvent.click(screen.getByRole('button', { name: 'Edit connection · Primary model' }))
  const modal = screen.getByRole('dialog', { name: 'Edit connection' })
  fireEvent.change(within(modal).getByLabelText(/Provider/), { target: { value: 'openai' } })
  fireEvent.change(within(modal).getByLabelText(/Model ID/), { target: { value: managed.model } })
  const field = within(modal).getByLabelText(/API key/)
  expect(field.type).toBe('password')
  fireEvent.change(field, { target: { value: 'only-for-test-fixture' } })
  fireEvent.click(within(modal).getByRole('button', { name: 'Test model' }))
  expect(await within(modal).findByText('Model responded. 17 ms')).toBeTruthy()
  expect(posts('/models')).toHaveLength(0)
  expect(JSON.parse(posts('/models/test')[0][1].body)).toEqual({ provider: 'openai', model: managed.model, apiKey: 'only-for-test-fixture' })
  fireEvent.click(within(modal).getByRole('button', { name: 'Save', exact: true }))
  await screen.findByText('fixture-v2')
  expect(localStorage.getItem(draftKey(state.owner, 'agent-config', 'a'))).not.toContain('only-for-test-fixture')
  fireEvent.click(screen.getByRole('button', { name: 'Test model' }))
  expect(await screen.findByText('Model responded. 17 ms')).toBeTruthy()
  expect(JSON.parse(posts('/models/test')[1][1].body)).toEqual({ modelKey: managed.key })
  tab('Publish')
  expect(await screen.findByText(/Unsaved changes must be saved/)).toBeTruthy()
  expect(screen.getByRole('button', { name: /Publish version/ }).disabled).toBe(true)
})

it('tests an unsaved voice key and model, then activates only when Save is pressed', async () => {
  fixture()
  const original = apiRequest.getMockImplementation()
  const path = '/v2/admin/jobi-voice/connection'
  apiRequest.mockImplementation((url, options) => {
    if (url === path && options.method === 'PUT') return Promise.resolve({
      provider: 'openai', stored: true, activeProvider: 'openai', available: true, model: 'gpt-transcribe',
    })
    if (url === path) return Promise.resolve({
      provider: 'groq', stored: true, activeProvider: 'groq', available: true, model: 'whisper-large-v3',
    })
    if (url === path + '?provider=openai') return Promise.resolve({
      provider: 'openai', stored: false, activeProvider: 'groq', available: false, model: 'gpt-transcribe',
    })
    if (url === path + '/test-key') return Promise.resolve({ connected: true })
    if (url === path + '/test-voice') return Promise.resolve({ text: 'Synthetic voice result.' })
    return original(url, options)
  })
  page(); await loaded(); tab('Voice')
  expect(await screen.findByDisplayValue('whisper-large-v3')).toBeTruthy()
  input('Provider', 'openai')
  await screen.findByDisplayValue('gpt-transcribe')
  input('API key', 'fixture-only-voice-key')
  fireEvent.click(screen.getByRole('button', { name: 'Test API key' }))
  await screen.findByText('API key can access this model.')
  fireEvent.click(screen.getByRole('button', { name: 'Test voice' }))
  await screen.findByText('Synthetic voice result.')
  for (const action of ['test-key', 'test-voice']) {
    expect(JSON.parse(posts('/' + action)[0][1].body)).toEqual({
      provider: 'openai', model: 'gpt-transcribe', apiKey: 'fixture-only-voice-key',
    })
  }
  expect(apiRequest.mock.calls.filter(([, request]) => request?.method === 'PUT')).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Save and activate' }))
  await screen.findByText('Active provider · OpenAI')
  expect(screen.getByLabelText('API key').value).toBe('')
  expect(JSON.stringify(localStorage)).not.toContain('fixture-only-voice-key')
})
