// IPC 通道名称（主进程与预加载共用，避免拼写错误）

export const IPC = {
  appVersion: 'app:version',
  appOpenExternal: 'app:open-external',
  configGet: 'config:get',
  configPatch: 'config:patch',
  storageInfo: 'storage:info',
  storageDefaultPath: 'storage:default-path',
  storageChoose: 'storage:choose',
  storagePick: 'storage:pick',
  storageSetup: 'storage:setup',
  storageOpen: 'storage:open',
  notesList: 'notes:list',
  notesCreate: 'notes:create',
  notesUpdate: 'notes:update',
  notesRemove: 'notes:remove',
  categoriesList: 'categories:list',
  categoriesCreate: 'categories:create',
  categoriesRename: 'categories:rename',
  categoriesSetColor: 'categories:set-color',
  categoriesRemove: 'categories:remove',
  windowMinimize: 'window:minimize',
  windowHide: 'window:hide',
  windowQuit: 'window:quit',
  eventQuickCreate: 'event:quick-create',
  eventOpenRequest: 'event:open-request',
  eventOpenSettings: 'event:open-settings'
} as const