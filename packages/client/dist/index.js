import { action as external_mobx_action, computed, createAtom, makeObservable, observable, observableRef, observableShallow } from "mobx";
import pino from "pino";
import { parseISO } from "date-fns";
import { Base64 } from "js-base64";
import { debounce, difference } from "lodash-es";
import { v4 } from "uuid";
import { LoroDoc } from "loro-crdt";
import { fetchResult, parseResponseAsJson } from "@sinkron/utils/fetch";
import { Result } from "@sinkron/utils/result";
import { createNanoEvents } from "nanoevents";
var global = globalThis;
function _check_private_redeclaration(obj, privateCollection) {
    if (privateCollection.has(obj)) throw new TypeError("Cannot initialize the same private elements twice on an object");
}
function _class_apply_descriptor_get(receiver, descriptor) {
    if (descriptor.get) return descriptor.get.call(receiver);
    return descriptor.value;
}
function _class_apply_descriptor_set(receiver, descriptor, value) {
    if (descriptor.set) descriptor.set.call(receiver, value);
    else {
        if (!descriptor.writable) throw new TypeError("attempted to set read only private field");
        descriptor.value = value;
    }
}
function _class_extract_field_descriptor(receiver, privateMap, action) {
    if (!privateMap.has(receiver)) throw new TypeError("attempted to " + action + " private field on non-instance");
    return privateMap.get(receiver);
}
function _class_private_field_get(receiver, privateMap) {
    var descriptor = _class_extract_field_descriptor(receiver, privateMap, "get");
    return _class_apply_descriptor_get(receiver, descriptor);
}
function _class_private_field_init(obj, privateMap, value) {
    _check_private_redeclaration(obj, privateMap);
    privateMap.set(obj, value);
}
function _class_private_field_set(receiver, privateMap, value) {
    var descriptor = _class_extract_field_descriptor(receiver, privateMap, "set");
    _class_apply_descriptor_set(receiver, descriptor, value);
    return value;
}
LoroDoc.prototype;
var _doc = /*#__PURE__*/ new WeakMap(), _atom = /*#__PURE__*/ new WeakMap();
class ObservableLoroDoc {
    get doc() {
        _class_private_field_get(this, _atom).reportObserved();
        return _class_private_field_get(this, _doc);
    }
    change(cb) {
        cb(_class_private_field_get(this, _doc));
        _class_private_field_get(this, _atom).reportChanged();
    }
    export(...args) {
        _class_private_field_get(this, _atom).reportObserved();
        return _class_private_field_get(this, _doc).export(...args);
    }
    fork(...args) {
        _class_private_field_get(this, _atom).reportObserved();
        return new ObservableLoroDoc(_class_private_field_get(this, _doc).fork(...args));
    }
    import(...args) {
        const res = _class_private_field_get(this, _doc).import(...args);
        _class_private_field_get(this, _atom).reportChanged();
        return res;
    }
    toJSON(...args) {
        _class_private_field_get(this, _atom).reportObserved();
        return _class_private_field_get(this, _doc).toJSON(...args);
    }
    version(...args) {
        _class_private_field_get(this, _atom).reportObserved();
        return _class_private_field_get(this, _doc).version(...args);
    }
    constructor(doc){
        _class_private_field_init(this, _doc, {
            writable: true,
            value: void 0
        });
        _class_private_field_init(this, _atom, {
            writable: true,
            value: void 0
        });
        _class_private_field_set(this, _doc, void 0 === doc ? new LoroDoc() : doc);
        _class_private_field_set(this, _atom, createAtom("ObservableLoroDoc"));
    }
}
const loroToBase64 = (doc)=>{
    const snapshot = doc.export({
        mode: "snapshot"
    });
    return Base64.fromUint8Array(snapshot);
};
const loroFromBase64 = (data)=>{
    const doc = new LoroDoc();
    doc.import(Base64.toUint8Array(data));
    return new ObservableLoroDoc(doc);
};
const mergeChanges = (toDoc, fromDoc)=>{
    const missingChanges = fromDoc.export({
        mode: "update",
        from: toDoc.version()
    });
    toDoc.import(missingChanges);
};
const hasChanges = (docA, docB)=>{
    const res = docA.version().compare(docB.version());
    return 1 === res || void 0 === res;
};
function collection_check_private_redeclaration(obj, privateCollection) {
    if (privateCollection.has(obj)) throw new TypeError("Cannot initialize the same private elements twice on an object");
}
function _class_private_method_get(receiver, privateSet, fn) {
    if (!privateSet.has(receiver)) throw new TypeError("attempted to get private field on non-instance");
    return fn;
}
function _class_private_method_init(obj, privateSet) {
    collection_check_private_redeclaration(obj, privateSet);
    privateSet.add(obj);
}
function _define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const FLUSH_DELAY = 1000;
const FLUSH_MAX_WAIT = 2000;
const BACKUP_DELAY = 10000;
const BACKUP_MAX_WAIT = 20000;
class ItemFile {
    get status() {
        return this.isCreated ? {
            kind: "created"
        } : this.queue.getStatus(this.props.id) || {
            kind: "pending"
        };
    }
    constructor(initial){
        _define_property(this, "props", void 0);
        _define_property(this, "source", void 0);
        _define_property(this, "isCreated", void 0);
        _define_property(this, "queue", void 0);
        const { props, source, isCreated, queue } = initial;
        this.props = props;
        this.source = source;
        this.isCreated = isCreated;
        this.queue = queue;
        makeObservable(this, {
            isCreated: observable,
            status: computed
        });
    }
}
const isItemChanged = (local, remote)=>null === local || null === remote || hasChanges(local.content, remote.content) || difference([
        ...local.files.keys()
    ], [
        ...remote.files.keys()
    ]).length > 0;
class Item {
    get data() {
        if (null === this.local) return;
        else return this.extractData?.(this.local.content.doc, this.local.files);
    }
    setState(state) {
        this.state = state;
    }
    constructor(initialValues, extractData){
        _define_property(this, "id", void 0);
        _define_property(this, "local", void 0);
        _define_property(this, "remote", void 0);
        _define_property(this, "state", void 0);
        _define_property(this, "localUpdatedAt", void 0);
        _define_property(this, "createdAt", void 0);
        _define_property(this, "updatedAt", void 0);
        _define_property(this, "extractData", void 0);
        let { id, remote, local, state, localUpdatedAt, createdAt, updatedAt } = initialValues;
        this.id = id;
        this.remote = remote;
        this.local = local;
        this.state = state;
        this.localUpdatedAt = localUpdatedAt;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.extractData = extractData;
        makeObservable(this, {
            remote: observable,
            local: observable,
            state: observable,
            setState: external_mobx_action,
            createdAt: observableRef,
            updatedAt: observableRef,
            localUpdatedAt: observableRef,
            data: computed
        });
    }
}
var collection_CollectionStatus = /*#__PURE__*/ function(CollectionStatus) {
    CollectionStatus["NotSynchronized"] = "not_synchronized";
    CollectionStatus["SyncInProgress"] = "sync_in_progress";
    CollectionStatus["SyncCompleted"] = "sync_completed";
    CollectionStatus["SyncError"] = "sync_error";
    CollectionStatus["SyncStopped"] = "sync_stopped";
    return CollectionStatus;
}({});
var _createItem = /*#__PURE__*/ new WeakSet(), _createItemFile = /*#__PURE__*/ new WeakSet(), _loadFromStore = /*#__PURE__*/ new WeakSet(), _send = /*#__PURE__*/ new WeakSet(), _handleSyncCompleteMessage = /*#__PURE__*/ new WeakSet(), _handleSyncErrorMessage = /*#__PURE__*/ new WeakSet(), _updateItemFiles = /*#__PURE__*/ new WeakSet(), _handleDocMessage = /*#__PURE__*/ new WeakSet(), _handleUpdateMessage = /*#__PURE__*/ new WeakSet(), _handleDeleteMessage = /*#__PURE__*/ new WeakSet(), _restoreItemRemoteState = /*#__PURE__*/ new WeakSet(), _handleChangeErrorMessage = /*#__PURE__*/ new WeakSet(), _handleGetErrorMessage = /*#__PURE__*/ new WeakSet(), _enqueueBackup = /*#__PURE__*/ new WeakSet(), _backup = /*#__PURE__*/ new WeakSet(), _enqueueFileUpload = /*#__PURE__*/ new WeakSet(), _flush = /*#__PURE__*/ new WeakSet(), _onChangeItem = /*#__PURE__*/ new WeakSet();
class SinkronCollection {
    dispose() {
        this.backupDebounced.cancel();
        this.flushDebounced.cancel();
        _class_private_method_get(this, _send, send).call(this, {
            kind: "sync_stop",
            col: this.col
        });
        this.status = "sync_stopped";
        this.client.closeChannel(this.channel);
    }
    onConnect() {
        this.status = "sync_in_progress";
        _class_private_method_get(this, _send, send).call(this, {
            kind: "sync_start",
            col: this.col,
            colrev: this.colrev
        });
    }
    onDisconnect() {
        this.status = "not_synchronized";
    }
    handleMessage(msg) {
        if ("sync_complete" === msg.kind) _class_private_method_get(this, _handleSyncCompleteMessage, handleSyncCompleteMessage).call(this, msg);
        else if ("sync_error" === msg.kind) _class_private_method_get(this, _handleSyncErrorMessage, handleSyncErrorMessage).call(this, msg);
        else if ("doc" === msg.kind) _class_private_method_get(this, _handleDocMessage, handleDocMessage).call(this, msg);
        else if ("update" === msg.kind) _class_private_method_get(this, _handleUpdateMessage, handleUpdateMessage).call(this, msg);
        else if ("delete" === msg.kind) _class_private_method_get(this, _handleDeleteMessage, handleDeleteMessage).call(this, msg);
        else if ("change_error" === msg.kind) _class_private_method_get(this, _handleChangeErrorMessage, handleChangeErrorMessage).call(this, msg);
        else if ("get_error" === msg.kind) _class_private_method_get(this, _handleGetErrorMessage, handleGetErrorMessage).call(this, msg);
        else this.logger.warn({
            msg
        }, "Received unexpected message type in the collection channel");
    }
    flushImmediate() {
        this.flushDebounced.cancel();
        _class_private_method_get(this, _flush, flush).call(this);
    }
    create(doc, props) {
        const { files = [] } = props ?? {};
        const id = v4();
        this.items.set(id, _class_private_method_get(this, _createItem, createItem).call(this, {
            id,
            remote: null,
            local: {
                content: new ObservableLoroDoc(doc),
                files: new Map(files.map((f)=>_class_private_method_get(this, _createItemFile, createItemFile).call(this, f)))
            },
            state: 1,
            localUpdatedAt: new Date()
        }));
        _class_private_method_get(this, _onChangeItem, onChangeItem).call(this, id, true);
        return id;
    }
    change(id, callback) {
        const item = this.items.get(id);
        if (void 0 === item) throw new Error("No item with id: " + id);
        if (null === item.local) throw new Error("Can't change deleted item: " + id);
        const doc = item.local.content;
        const version = doc.version();
        doc.change(callback);
        if (0 === doc.version().compare(version)) return;
        item.localUpdatedAt = new Date();
        item.setState(1);
        _class_private_method_get(this, _onChangeItem, onChangeItem).call(this, id, false);
    }
    delete(id) {
        const item = this.items.get(id);
        if (!item) throw new Error(`No item with such id: "${id}"`);
        if (null === item.remote) return void this.items.delete(id);
        item.local = null;
        item.setState(1);
        _class_private_method_get(this, _onChangeItem, onChangeItem).call(this, id, true);
    }
    addFile(id, props) {
        const item = this.items.get(id);
        if (!item) throw new Error(`No item with such id: "${id}"`);
        if (null === item.local) throw new Error("Can't update deleted item: " + id);
        const [fileId, file] = _class_private_method_get(this, _createItemFile, createItemFile).call(this, props);
        item.local.files.set(fileId, file);
        item.setState(1);
        _class_private_method_get(this, _onChangeItem, onChangeItem).call(this, id, true);
        return fileId;
    }
    deleteFile(id, fileId) {
        const item = this.items.get(id);
        if (!item) throw new Error(`No item with such id: "${id}"`);
        if (null === item.local) throw new Error("Can't update deleted item: " + id);
        item.local.files.delete(fileId);
        item.setState(1);
        _class_private_method_get(this, _onChangeItem, onChangeItem).call(this, id, true);
    }
    constructor(props){
        _class_private_method_init(this, _createItem);
        _class_private_method_init(this, _createItemFile);
        _class_private_method_init(this, _loadFromStore);
        _class_private_method_init(this, _send);
        _class_private_method_init(this, _handleSyncCompleteMessage);
        _class_private_method_init(this, _handleSyncErrorMessage);
        _class_private_method_init(this, _updateItemFiles);
        _class_private_method_init(this, _handleDocMessage);
        _class_private_method_init(this, _handleUpdateMessage);
        _class_private_method_init(this, _handleDeleteMessage);
        _class_private_method_init(this, _restoreItemRemoteState);
        _class_private_method_init(this, _handleChangeErrorMessage);
        _class_private_method_init(this, _handleGetErrorMessage);
        _class_private_method_init(this, _enqueueBackup);
        _class_private_method_init(this, _backup);
        _class_private_method_init(this, _enqueueFileUpload);
        _class_private_method_init(this, _flush);
        _class_private_method_init(this, _onChangeItem);
        _define_property(this, "client", void 0);
        _define_property(this, "channel", void 0);
        _define_property(this, "store", void 0);
        _define_property(this, "col", void 0);
        _define_property(this, "extractData", void 0);
        _define_property(this, "logger", void 0);
        _define_property(this, "isLoadedFromStore", false);
        _define_property(this, "initialSyncCompleted", false);
        _define_property(this, "status", "not_synchronized");
        _define_property(this, "colrev", 0);
        _define_property(this, "items", new Map());
        _define_property(this, "backupQueue", new Set());
        _define_property(this, "backupDebounced", void 0);
        _define_property(this, "flushQueue", new Set());
        _define_property(this, "flushDebounced", void 0);
        this.col = props.col;
        this.extractData = props.extractData;
        this.client = props.client;
        this.channel = props.channel;
        this.store = props.store;
        this.logger = props.logger;
        makeObservable(this, {
            items: observableShallow,
            colrev: observable,
            isLoadedFromStore: observable,
            status: observable,
            initialSyncCompleted: observable
        });
        this.flushDebounced = debounce(_class_private_method_get(this, _flush, flush).bind(this), FLUSH_DELAY, {
            maxWait: FLUSH_MAX_WAIT
        });
        this.backupDebounced = debounce(_class_private_method_get(this, _backup, backup).bind(this), BACKUP_DELAY, {
            maxWait: BACKUP_MAX_WAIT
        });
        _class_private_method_get(this, _loadFromStore, loadFromStore).call(this);
    }
}
function createItem(initialValues) {
    return new Item(initialValues, this.extractData);
}
function createItemFile(props) {
    const fileId = v4();
    const itemFile = new ItemFile({
        props: {
            id: fileId,
            size: props.size,
            contentType: props.contentType
        },
        source: props.source,
        isCreated: false,
        queue: this.client.uploadQueue
    });
    return [
        fileId,
        itemFile
    ];
}
async function loadFromStore() {
    if (!this.store) return;
    const { colrev, items } = await this.store.load();
    this.colrev = colrev;
    items.forEach((stored)=>{
        const { id, local, remote } = stored;
        let localData;
        if (null === local) localData = null;
        else {
            const localFiles = new Map();
            local?.files.forEach((f)=>{
                localFiles.set(f.props.id, new ItemFile({
                    props: f.props,
                    isCreated: f.isCreated,
                    source: null,
                    queue: this.client.uploadQueue
                }));
            });
            localData = {
                content: local.content,
                files: localFiles
            };
        }
        let remoteData;
        if (null === remote) remoteData = null;
        else {
            const remoteFiles = new Map();
            remote?.files.forEach((f)=>{
                const localFile = localData?.files.get(f.props.id);
                if (localFile) remoteFiles.set(f.props.id, localFile);
                else remoteFiles.set(f.props.id, new ItemFile({
                    props: f.props,
                    isCreated: f.isCreated,
                    source: null,
                    queue: this.client.uploadQueue
                }));
            });
            remoteData = {
                content: remote.content,
                files: remoteFiles
            };
        }
        const isChanged = isItemChanged(localData, remoteData);
        const item = _class_private_method_get(this, _createItem, createItem).call(this, {
            id,
            local: localData,
            remote: remoteData,
            state: isChanged ? 1 : 3,
            localUpdatedAt: stored.localUpdatedAt,
            createdAt: stored.createdAt,
            updatedAt: stored.updatedAt
        });
        this.items.set(id, item);
        if (isChanged) this.flushQueue.add(id);
    });
    this.logger.debug({
        items: items.length,
        colrev
    }, "Loaded items from the local store");
    this.isLoadedFromStore = true;
}
function send(msg) {
    this.client.send(this.channel, msg);
}
function handleSyncCompleteMessage(msg) {
    this.colrev = msg.colrev;
    _class_private_method_get(this, _flush, flush).call(this);
    this.status = "sync_completed";
    this.initialSyncCompleted = true;
    this.logger.info("Collection sync completed");
    _class_private_method_get(this, _backup, backup).call(this);
}
function handleSyncErrorMessage(msg) {
    this.logger.warn({
        msg
    }, "Sync error");
    this.status = "sync_error";
    this.client.closeChannel(this.channel);
}
function updateItemFiles(item, files) {
    const remote = item.remote;
    const remoteAddedFiles = files.filter((f)=>!remote.files.has(f.id));
    remoteAddedFiles.forEach((props)=>{
        const localFile = item.local?.files.get(props.id);
        if (localFile) {
            this.logger.debug({
                id: item.id,
                fileId: props.id
            }, "Acknowledged creation of the local file");
            localFile.isCreated = true;
            remote.files.set(localFile.props.id, localFile);
        } else {
            this.logger.debug({
                id: item.id,
                fileId: props.id
            }, "Received new file");
            const file = new ItemFile({
                props,
                isCreated: true,
                source: null,
                queue: this.client.uploadQueue
            });
            remote.files.set(props.id, file);
            item.local?.files.set(props.id, file);
        }
    });
    const remoteDeletedFiles = difference([
        ...remote.files.keys()
    ], files.map((f)=>f.id));
    remoteDeletedFiles.map((id)=>{
        this.logger.debug({
            id: item.id,
            fileId: id
        }, "Removed file from item");
        item.local?.files.delete(id);
        remote.files.delete(id);
    });
}
function handleDocMessage(msg) {
    const { colrev, id, content, files, createdAt, updatedAt } = msg;
    this.colrev = colrev;
    if (null === content) {
        this.items.delete(id);
        _class_private_method_get(this, _enqueueBackup, enqueueBackup).call(this, id);
        return;
    }
    const doc = loroFromBase64(content);
    const item = this.items.get(id);
    if (void 0 === item || 4 === item.state) {
        const filesMap = new Map(files.map((props)=>[
                props.id,
                new ItemFile({
                    props,
                    source: null,
                    isCreated: true,
                    queue: this.client.uploadQueue
                })
            ]));
        const newItem = _class_private_method_get(this, _createItem, createItem).call(this, {
            id,
            remote: {
                content: doc,
                files: filesMap
            },
            local: {
                content: doc.fork(),
                files: new Map(filesMap)
            },
            state: 3,
            updatedAt: parseISO(updatedAt),
            createdAt: parseISO(createdAt)
        });
        this.items.set(id, newItem);
        this.logger.debug({
            id
        }, "Received new doc");
    } else {
        if (null === item.remote) item.remote = {
            content: doc,
            files: new Map()
        };
        else item.remote.content = doc;
        const remote = item.remote;
        if (null !== item.local) mergeChanges(item.local.content, remote.content);
        _class_private_method_get(this, _updateItemFiles, updateItemFiles).call(this, item, msg.files);
        item.updatedAt = parseISO(updatedAt);
        item.createdAt = parseISO(createdAt);
        const isChanged = isItemChanged(item.local, item.remote);
        item.setState(isChanged ? 1 : 3);
        if (isChanged) {
            this.logger.debug({
                id
            }, "Merged remote doc into local");
            this.flushQueue.add(id);
        } else {
            this.logger.debug({
                id
            }, "Received remote doc identical to local");
            this.flushQueue.delete(id);
        }
    }
    _class_private_method_get(this, _enqueueBackup, enqueueBackup).call(this, id);
}
function handleUpdateMessage(msg) {
    const { colrev, id, contentUpdate, files, updatedAt } = msg;
    this.colrev = colrev;
    const item = this.items.get(id);
    if (!item) {
        this.logger.warn({
            id
        }, "Can't apply changes, unknown doc");
        _class_private_method_get(this, _send, send).call(this, {
            kind: "get",
            col: this.col,
            id
        });
        return;
    }
    if (null === item.remote) {
        this.logger.warn({
            id
        }, "Can't apply changes, doc is not created");
        _class_private_method_get(this, _send, send).call(this, {
            kind: "get",
            col: this.col,
            id
        });
        return;
    }
    if (null !== contentUpdate) try {
        const parsedUpdate = Base64.toUint8Array(contentUpdate);
        item.remote.content.import(parsedUpdate);
        if (null !== item.local) item.local.content.import(parsedUpdate);
    } catch (error) {
        this.logger.warn({
            id,
            error
        }, "Can't import changes, loro error");
        _class_private_method_get(this, _send, send).call(this, {
            kind: "get",
            col: this.col,
            id
        });
        return;
    }
    _class_private_method_get(this, _updateItemFiles, updateItemFiles).call(this, item, files);
    item.updatedAt = parseISO(updatedAt);
    this.logger.debug({
        id
    }, "Recieved and applied update to the existing doc");
    const isChanged = isItemChanged(item.local, item.remote);
    item.setState(isChanged ? 1 : 3);
    if (isChanged) this.flushQueue.add(id);
    else this.flushQueue.delete(id);
    _class_private_method_get(this, _enqueueBackup, enqueueBackup).call(this, id);
}
function handleDeleteMessage(msg) {
    const { colrev, id } = msg;
    this.colrev = colrev;
    const deleted = this.items.delete(id);
    if (!deleted) return;
    this.logger.debug({
        id
    }, "Deleted doc");
    _class_private_method_get(this, _enqueueBackup, enqueueBackup).call(this, id);
}
function restoreItemRemoteState(item) {
    if (null === item.remote) this.items.delete(item.id);
    else {
        item.local = {
            content: new ObservableLoroDoc(item.remote.content.doc.fork()),
            files: new Map(item.remote.files)
        };
        item.setState(3);
    }
}
function handleChangeErrorMessage(msg) {
    let { id, code } = msg;
    const item = this.items.get(id);
    if (void 0 === item) return;
    this.logger.warn({
        id,
        code
    }, "Rejected change for item");
    if ("not_found" === code) {
        this.logger.warn({
            id
        }, "Document not found");
        item.remote = null;
        this.flushQueue.add(id);
        return;
    }
    if ("forbidden" === code) {
        this.logger.warn({
            id
        }, "Forbidden");
        _class_private_method_get(this, _restoreItemRemoteState, restoreItemRemoteState).call(this, item);
        return;
    }
    if ("content_too_large" === code) {
        this.logger.warn({
            id
        }, "Content is too large");
        _class_private_method_get(this, _restoreItemRemoteState, restoreItemRemoteState).call(this, item);
        return;
    }
    if ("insufficient_storage" === code) return;
    if ("file_not_found" === msg.code || "file_missing_chunks" === msg.code) {
        const file = item.local?.files.get(msg.fileId);
        if (file) file.isCreated = false;
        return;
    }
    _class_private_method_get(this, _send, send).call(this, {
        kind: "get",
        id,
        col: this.col
    });
}
function handleGetErrorMessage(msg) {
    const { id, code } = msg;
    this.logger.warn({
        msg
    }, "Get error");
    if ("not_found" === code) {
        this.logger.warn({
            id
        }, "Document doesn't exist");
        this.items.delete(id);
    }
}
function enqueueBackup(id) {
    this.backupQueue.add(id);
    this.backupDebounced();
}
async function backup() {
    if (!this.store) return;
    if (0 === this.backupQueue.size) return;
    const colrev = this.colrev;
    const clonedQueue = new Set();
    for (const key of this.backupQueue)clonedQueue.add(key);
    this.backupQueue.clear();
    for (const key of clonedQueue){
        const item = this.items.get(key);
        if (item) await this.store.save(key, item);
        else await this.store.delete(key);
    }
    await this.store.colrev(colrev);
    this.logger.debug({
        items: clonedQueue.size
    }, "Completed backup to the local store");
}
function enqueueFileUpload(itemId, file) {
    this.client.uploadQueue.add({
        id: file.props.id,
        colId: this.col,
        size: file.props.size,
        source: file.source,
        onComplete: (status)=>{
            this.logger.debug({
                fileId: file.props.id,
                status
            }, "File upload finished");
            this.flushQueue.add(itemId);
            this.flushImmediate();
        }
    });
}
function flush() {
    this.logger.debug({
        items: this.flushQueue.size
    }, "Flushing changes");
    this.flushQueue.forEach((id)=>{
        const item = this.items.get(id);
        if (void 0 === item) return;
        if (null !== item.local && null === item.remote) {
            let isUploadIncomplete = false;
            item.local.files.forEach((file)=>{
                const status = this.client.uploadQueue.getStatus(file.props.id);
                if (void 0 === status) {
                    _class_private_method_get(this, _enqueueFileUpload, enqueueFileUpload).call(this, item.id, file);
                    isUploadIncomplete = true;
                    return;
                }
                if ("completed" !== status.kind) isUploadIncomplete = true;
            });
            if (isUploadIncomplete) return;
            const msg = {
                kind: "create",
                col: this.col,
                id,
                content: loroToBase64(item.local.content),
                files: [
                    ...item.local.files.keys()
                ]
            };
            _class_private_method_get(this, _send, send).call(this, msg);
        } else if (null === item.local && null !== item.remote) {
            const msg = {
                kind: "delete",
                col: this.col,
                id
            };
            _class_private_method_get(this, _send, send).call(this, msg);
        } else if (null !== item.local && null !== item.remote) {
            const localFileIds = [
                ...item.local.files.keys()
            ];
            const remoteFileIds = [
                ...item.remote.files.keys()
            ];
            const locallyCreatedFiles = difference(localFileIds, remoteFileIds);
            let isUploadIncomplete = false;
            locallyCreatedFiles.map((fileId)=>{
                const file = item.local.files.get(fileId);
                const status = this.client.uploadQueue.getStatus(fileId);
                if (void 0 === status) {
                    _class_private_method_get(this, _enqueueFileUpload, enqueueFileUpload).call(this, item.id, file);
                    isUploadIncomplete = true;
                    return;
                }
                if ("completed" !== status.kind) isUploadIncomplete = true;
            });
            if (isUploadIncomplete) return;
            const locallyDeletedFiles = difference(remoteFileIds, localFileIds);
            const contentUpdate = item.local.content.export({
                mode: "update",
                from: item.remote.content.version()
            });
            const msg = {
                kind: "update",
                col: this.col,
                id,
                contentUpdate: Base64.fromUint8Array(contentUpdate),
                filesUpdate: {
                    add: locallyCreatedFiles,
                    delete: locallyDeletedFiles
                }
            };
            _class_private_method_get(this, _send, send).call(this, msg);
        }
        item.setState(2);
    });
    this.flushQueue.clear();
}
function onChangeItem(id, flushImmediate) {
    _class_private_method_get(this, _enqueueBackup, enqueueBackup).call(this, id);
    this.flushQueue.add(id);
    if ("sync_completed" === this.status) if (flushImmediate) this.flushImmediate();
    else this.flushDebounced();
}
function fileApi_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const isSinkronErrorResponse = (data)=>"object" == typeof data && "error" in data && "object" == typeof data.error;
const fetchSinkronApi = async (url, options)=>{
    const res = await fetchResult(url, options);
    if (!res.isOk && "response_error" === res.error.kind) {
        const parseRes = await parseResponseAsJson(res.error.response);
        if (!parseRes.isOk) return parseRes;
        if (isSinkronErrorResponse(parseRes.value)) {
            const error = parseRes.value.error;
            return Result.err({
                kind: "server_error",
                error
            });
        }
    }
    return res;
};
const AUTH_HEADER = "x-sinkron-auth-token";
class FileApi {
    async initFileUpload(props) {
        let res = await fetchSinkronApi(`${this.url}/files/init_file_upload`, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                [AUTH_HEADER]: this.authToken
            },
            body: JSON.stringify(props)
        });
        if (!res.isOk) return res;
        return Result.ok(void 0);
    }
    async uploadFileChunk(props) {
        const query = new URLSearchParams({
            colId: props.colId,
            fileId: props.fileId,
            chunkNumber: String(props.chunkNumber)
        }).toString();
        const url = `${this.url}/files/upload_file_chunk?${query}`;
        const res = await fetchSinkronApi(url, {
            method: "POST",
            headers: {
                "content-type": "application/octet-stream",
                [AUTH_HEADER]: this.authToken
            },
            body: props.data
        });
        if (!res.isOk) return res;
        return Result.ok(void 0);
    }
    constructor(props){
        fileApi_define_property(this, "url", void 0);
        fileApi_define_property(this, "authToken", void 0);
        this.url = props.url;
        this.authToken = props.authToken;
    }
}
function fileSource_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const CHUNK_SIZE = 5242880;
class BlobFileSource {
    async getChunk(chunk) {
        if (chunk < 1) throw new Error(`Invalid chunk number: ${chunk}, numeration starts from 1`);
        let chunks = Math.ceil(this.file.size / CHUNK_SIZE);
        console.log("CHUNK", chunks, chunk);
        if (chunk > chunks) return null;
        let start = (chunk - 1) * CHUNK_SIZE;
        let end = Math.min(start + CHUNK_SIZE, this.file.size);
        let slice = this.file.slice(start, end);
        return new Blob([
            await slice.arrayBuffer()
        ]);
    }
    url() {
        if (void 0 === this.cachedUrl) this.cachedUrl = URL.createObjectURL(this.file);
        return this.cachedUrl;
    }
    constructor(file){
        fileSource_define_property(this, "file", void 0);
        fileSource_define_property(this, "cachedUrl", void 0);
        this.file = file;
    }
}
function heartbeat_check_private_redeclaration(obj, privateCollection) {
    if (privateCollection.has(obj)) throw new TypeError("Cannot initialize the same private elements twice on an object");
}
function heartbeat_class_private_method_get(receiver, privateSet, fn) {
    if (!privateSet.has(receiver)) throw new TypeError("attempted to get private field on non-instance");
    return fn;
}
function heartbeat_class_private_method_init(obj, privateSet) {
    heartbeat_check_private_redeclaration(obj, privateSet);
    privateSet.add(obj);
}
function heartbeat_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const initialHeartbeatDelay = 1000;
var _sendHeartbeat = /*#__PURE__*/ new WeakSet();
class Heartbeat {
    dispose() {
        clearTimeout(this.heartbeatTimer);
        clearTimeout(this.timeoutTimer);
    }
    handleHeartbeatResponse(i) {
        this.props.logger?.debug("Recieved hearbeat response");
        clearTimeout(this.timeoutTimer);
        this.heartbeatTimer = setTimeout(()=>heartbeat_class_private_method_get(this, _sendHeartbeat, sendHeartbeat).call(this, i + 1), this.props.heartbeatInterval);
    }
    constructor(props){
        heartbeat_class_private_method_init(this, _sendHeartbeat);
        heartbeat_define_property(this, "props", void 0);
        heartbeat_define_property(this, "heartbeatTimer", void 0);
        heartbeat_define_property(this, "timeoutTimer", void 0);
        this.props = props;
        this.heartbeatTimer = setTimeout(()=>heartbeat_class_private_method_get(this, _sendHeartbeat, sendHeartbeat).call(this, 1), initialHeartbeatDelay);
    }
}
function sendHeartbeat(i) {
    const { logger, heartbeat, timeout, onTimeout } = this.props;
    logger?.debug(`Sending heartbeat: ${i}`);
    heartbeat(i);
    clearTimeout(this.timeoutTimer);
    this.timeoutTimer = setTimeout(()=>{
        logger?.debug("No heartbeat response for too long, timeout");
        onTimeout();
    }, timeout);
}
function transport_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
class WebSocketTransport {
    open() {
        const url = "function" == typeof this.url ? this.url() : this.url;
        this.logger?.debug({
            url
        }, "Connecting to websocket");
        this.ws = new this.webSocketImpl(url);
        this.ws.addEventListener("open", ()=>{
            this.logger?.debug("Websocket connection open");
            this.emitter.emit("open");
        });
        this.ws.addEventListener("message", (event)=>{
            this.emitter.emit("message", event.data);
        });
        this.ws.addEventListener("close", ()=>{
            this.logger?.debug("Websocket connection close");
            this.emitter.emit("close");
            this.ws = void 0;
        });
        this.ws.addEventListener("error", (err)=>{
            this.logger?.debug({
                err
            }, "Websocket connection error");
            this.ws?.close();
        });
    }
    close() {
        this.ws?.close();
    }
    send(msg) {
        if (this.ws && 1 === this.ws.readyState) this.ws.send(msg);
        else throw new Error("Couldn't send message: connection is closed");
    }
    constructor(props){
        transport_define_property(this, "emitter", createNanoEvents());
        transport_define_property(this, "url", void 0);
        transport_define_property(this, "webSocketImpl", void 0);
        transport_define_property(this, "ws", void 0);
        transport_define_property(this, "logger", void 0);
        const { url, webSocketImpl, logger } = props;
        this.url = url;
        this.webSocketImpl = webSocketImpl || global.WebSocket;
        this.logger = logger;
    }
}
function exponentialBackoff_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
class ExponentialBackoff {
    schedule(cb) {
        clearTimeout(this.timer);
        this.timer = setTimeout(()=>cb(), this.currentTimeout);
        this.currentTimeout = Math.min(this.props.maxTimeout, 2 * this.currentTimeout);
    }
    reset() {
        this.currentTimeout = this.props.initialTimeout;
        clearTimeout(this.timer);
    }
    constructor(props){
        exponentialBackoff_define_property(this, "props", void 0);
        exponentialBackoff_define_property(this, "currentTimeout", void 0);
        exponentialBackoff_define_property(this, "timer", void 0);
        this.props = props;
        this.currentTimeout = this.props.initialTimeout;
    }
}
function uploadQueue_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const INITIAL_STATUS = {
    kind: "in_progress",
    isInitialized: false,
    chunksUploaded: 0
};
class UploadQueueItem {
    constructor(props){
        uploadQueue_define_property(this, "id", void 0);
        uploadQueue_define_property(this, "colId", void 0);
        uploadQueue_define_property(this, "size", void 0);
        uploadQueue_define_property(this, "source", void 0);
        uploadQueue_define_property(this, "onComplete", void 0);
        uploadQueue_define_property(this, "status", void 0);
        const { id, colId, size, source, onComplete } = props;
        this.id = id;
        this.colId = colId;
        this.size = size;
        this.source = source;
        this.onComplete = onComplete;
        this.status = {
            ...INITIAL_STATUS
        };
        makeObservable(this, {
            status: observableRef
        });
    }
}
class UploadQueue {
    getStatus(id) {
        return this.items.get(id)?.status;
    }
    add(props) {
        if (this.items.has(props.id)) return;
        const item = new UploadQueueItem(props);
        this.items.set(props.id, item);
        this.pendingItems.push(item);
        if (!this.isRunning) this.start();
    }
    remove(fileId) {
        this.items.delete(fileId);
        const index = this.pendingItems.findIndex((item)=>item.id === fileId);
        if (-1 !== index) this.pendingItems.splice(index, 1);
        if (this.currentItem?.id === fileId) {
            this.currentItem = void 0;
            this.exponentialBackoff.reset();
        }
    }
    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.performIteration();
    }
    stop() {
        this.isRunning = false;
        this.exponentialBackoff.reset();
    }
    async performIteration() {
        if (!this.isRunning) return;
        let currentItem = this.currentItem;
        if (void 0 === currentItem) {
            const nextItem = this.pendingItems.shift();
            if (void 0 !== nextItem) currentItem = this.currentItem = nextItem;
            else {
                this.isRunning = false;
                return;
            }
        }
        const result = await this.performItemIteration(currentItem);
        switch(result){
            case 0:
                this.exponentialBackoff.reset();
                this.performIteration();
                break;
            case 1:
                if (currentItem === this.currentItem) currentItem.onComplete(currentItem.status);
                this.currentItem = void 0;
                this.exponentialBackoff.reset();
                this.performIteration();
                break;
            case 2:
                this.exponentialBackoff.schedule(()=>{
                    this.performIteration();
                });
                break;
            case 3:
                this.currentItem = void 0;
                this.performIteration();
                break;
        }
    }
    handleItemUploadError(item, error) {
        switch(error.kind){
            case "request_aborted":
                item.status = {
                    kind: "failed",
                    error: {
                        code: "upload_aborted"
                    }
                };
                return 1;
            case "request_error":
                return 2;
            case "response_parse_error":
                item.status = {
                    kind: "failed",
                    error: {
                        code: "unexpected_server_error",
                        error
                    }
                };
                return 1;
            case "response_error":
                return 2;
            case "server_error":
                item.status = {
                    kind: "failed",
                    error: error.error
                };
                return 1;
        }
    }
    async performItemIteration(item) {
        const { id, colId, size, status } = item;
        if ("in_progress" !== status.kind) return 3;
        if (!status.isInitialized) {
            let res = await this.fileApi.initFileUpload({
                colId,
                fileId: id,
                size
            });
            if (!res.isOk) return this.handleItemUploadError(item, res.error);
            status.isInitialized = true;
            return 0;
        }
        const chunkNumber = status.chunksUploaded + 1;
        const data = await item.source.getChunk(chunkNumber);
        if (null === data) {
            item.status = {
                kind: "failed",
                error: {
                    code: "chunk_read_error"
                }
            };
            return 1;
        }
        const res = await this.fileApi.uploadFileChunk({
            colId,
            fileId: id,
            chunkNumber,
            data: new Blob([
                data
            ])
        });
        if (!res.isOk) return this.handleItemUploadError(item, res.error);
        status.chunksUploaded += 1;
        const totalChunks = Math.ceil(item.size / CHUNK_SIZE);
        if (status.chunksUploaded !== totalChunks) return 0;
        else {
            item.status = {
                kind: "completed"
            };
            return 1;
        }
    }
    constructor(fileApi){
        uploadQueue_define_property(this, "items", new Map());
        uploadQueue_define_property(this, "pendingItems", []);
        uploadQueue_define_property(this, "currentItem", void 0);
        uploadQueue_define_property(this, "isRunning", false);
        uploadQueue_define_property(this, "fileApi", void 0);
        uploadQueue_define_property(this, "exponentialBackoff", void 0);
        this.fileApi = fileApi;
        this.exponentialBackoff = new ExponentialBackoff({
            initialTimeout: 333,
            maxTimeout: 10000
        });
        makeObservable(this, {
            items: observableShallow,
            isRunning: observable
        });
    }
}
function autoReconnect_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
const defaultProps = {
    initialTimeout: 333,
    maxTimeout: 10000
};
class AutoReconnect {
    onOpen() {
        this.currentTimeout = this.initialTimeout;
    }
    onClose() {
        if (this.isStopped) return;
        this.timer = setTimeout(()=>{
            this.connect();
        }, this.currentTimeout);
        this.currentTimeout = Math.min(this.maxTimeout, 2 * this.currentTimeout);
    }
    stop() {
        clearTimeout(this.timer);
        this.isStopped = true;
    }
    constructor(inProps){
        autoReconnect_define_property(this, "initialTimeout", void 0);
        autoReconnect_define_property(this, "maxTimeout", void 0);
        autoReconnect_define_property(this, "connect", void 0);
        autoReconnect_define_property(this, "currentTimeout", void 0);
        autoReconnect_define_property(this, "isStopped", false);
        autoReconnect_define_property(this, "timer", void 0);
        const { initialTimeout, maxTimeout, connect } = {
            ...defaultProps,
            ...inProps
        };
        this.initialTimeout = initialTimeout;
        this.maxTimeout = maxTimeout;
        this.connect = connect;
        this.currentTimeout = this.initialTimeout;
        this.connect();
    }
}
function src_define_property(obj, key, value) {
    if (key in obj) Object.defineProperty(obj, key, {
        value: value,
        enumerable: true,
        configurable: true,
        writable: true
    });
    else obj[key] = value;
    return obj;
}
var src_ConnectionStatus = /*#__PURE__*/ function(ConnectionStatus) {
    ConnectionStatus["Disconnected"] = "disconnected";
    ConnectionStatus["Connected"] = "connected";
    ConnectionStatus["Ready"] = "ready";
    ConnectionStatus["Error"] = "error";
    return ConnectionStatus;
}({});
const defaultLogger = (level = "debug")=>{
    const logger = pino({
        transport: {
            target: "pino-pretty"
        }
    });
    logger.level = level;
    return logger;
};
const parseMessage = (msg)=>{
    const match = msg.match(/^(\d{1,6}):(.*)$/);
    if (!match) return null;
    const channel = parseInt(match[1], 10);
    const rest = match[2];
    try {
        const parsed = JSON.parse(rest);
        return {
            channel,
            message: parsed
        };
    } catch  {
        return null;
    }
};
class SinkronClient {
    destroy() {
        this.isDestroyed = true;
        for (const collection of Object.values(this.collections))collection.dispose();
        this.disconnect?.();
        this.heartbeat?.dispose();
    }
    collection(props) {
        if (this.isDestroyed) throw new Error("Couldn't create collection. Client is already destroyed");
        const channel = this.next_channel_index;
        this.next_channel_index += 1;
        const collection = new SinkronCollection({
            client: this,
            channel,
            store: this.store ? this.store(props.col) : void 0,
            logger: this.logger.child({
                col: props.col
            }, {
                msgPrefix: "[Collection] "
            }),
            ...props
        });
        this.collections[channel] = collection;
        if ("connected" === this.status) collection.onConnect();
        this.clientLogger.info({
            channel,
            col: props.col
        }, "Opened new collection channel");
        return collection;
    }
    onConnect() {
        this.clientLogger.info("Connection established");
        this.status = "connected";
        this.uploadQueue.start();
        this.heartbeat = new Heartbeat({
            logger: this.clientLogger,
            heartbeat: (i)=>{
                this.logger.trace({
                    heartbeat: i
                }, "Sending heartbeat");
                const heartbeat = {
                    kind: "h",
                    i
                };
                this.send(0, heartbeat);
            },
            heartbeatInterval: 30000,
            timeout: 5000,
            onTimeout: ()=>{
                this.logger.warn("No response from server for too long, disconnecting");
                this.transport.close();
            }
        });
        for (const col of Object.values(this.collections))col.onConnect();
    }
    onDisconnect() {
        this.clientLogger.info("Connection closed");
        this.status = "disconnected";
        this.uploadQueue.stop();
        this.heartbeat?.dispose();
        this.heartbeat = void 0;
        for (const col of Object.values(this.collections))col.onDisconnect();
    }
    handleMessage(msg) {
        this.clientLogger.trace({
            msg
        }, "Received message");
        const parsed = parseMessage(msg);
        if (null === parsed) return void this.clientLogger.error({
            msg
        }, "Couldn't parse message");
        const { channel, message } = parsed;
        if (0 === channel) this.handleSystemMessage(message);
        else {
            const col = this.collections[channel];
            if (col) col.handleMessage(message);
            else {
                this.clientLogger.warn({
                    channel
                }, "Received message in the closed channel");
                if ("col" in message) this.send(channel, {
                    kind: "sync_stop",
                    col: message.col
                });
            }
        }
    }
    handleSystemMessage(msg) {
        if ("h" === msg.kind) {
            this.clientLogger.trace("Recieved hearbeat response");
            this.heartbeat?.handleHeartbeatResponse(msg.i);
        } else if ("connection_error" === msg.kind) {
            this.clientLogger.warn({
                code: msg.code
            }, "Received connection error, disconnecting");
            this.disconnect?.();
            this.errorHandler?.(msg);
        }
    }
    send(channel, msg) {
        this.transport.send(String(channel) + ":" + JSON.stringify(msg));
    }
    closeChannel(channel) {
        this.clientLogger.info({
            channel
        }, "Closing channel");
        delete this.collections[channel];
    }
    constructor(props){
        src_define_property(this, "fileApi", void 0);
        src_define_property(this, "uploadQueue", void 0);
        src_define_property(this, "logger", void 0);
        src_define_property(this, "clientLogger", void 0);
        src_define_property(this, "store", void 0);
        src_define_property(this, "errorHandler", void 0);
        src_define_property(this, "next_channel_index", 1);
        src_define_property(this, "collections", {});
        src_define_property(this, "transport", void 0);
        src_define_property(this, "status", "disconnected");
        src_define_property(this, "heartbeat", void 0);
        src_define_property(this, "autoReconnect", void 0);
        src_define_property(this, "disconnect", void 0);
        src_define_property(this, "isDestroyed", false);
        const { store, errorHandler, logger, wsUrl, apiUrl, authToken, webSocketImpl } = props;
        this.logger = void 0 === logger ? defaultLogger() : logger;
        this.clientLogger = this.logger.child({}, {
            msgPrefix: "[Client] "
        });
        this.fileApi = new FileApi({
            url: apiUrl,
            authToken
        });
        this.uploadQueue = new UploadQueue(this.fileApi);
        this.store = store;
        this.errorHandler = errorHandler;
        makeObservable(this, {
            status: observable,
            onConnect: external_mobx_action,
            onDisconnect: external_mobx_action,
            isDestroyed: observable
        });
        this.transport = new WebSocketTransport({
            url: `${wsUrl}?token=${authToken}`,
            webSocketImpl,
            logger: this.logger.child({}, {
                msgPrefix: "[WebSocketTransport] "
            })
        });
        this.transport.emitter.on("open", ()=>this.onConnect());
        this.transport.emitter.on("close", ()=>this.onDisconnect());
        this.transport.emitter.on("message", (msg)=>{
            try {
                this.handleMessage(msg);
            } catch (e) {
                this.clientLogger.error({
                    error: e
                }, "Unhandled exception in message handler");
            }
        });
        if (props.noAutoReconnect) {
            this.transport.open();
            this.disconnect = ()=>this.transport.close();
        } else {
            this.autoReconnect = new AutoReconnect({
                connect: ()=>this.transport.open()
            });
            this.transport.emitter.on("open", ()=>this.autoReconnect?.onOpen());
            this.transport.emitter.on("close", ()=>this.autoReconnect?.onClose());
            this.disconnect = ()=>{
                this.autoReconnect?.stop();
                this.transport.close();
            };
        }
    }
}
export { BlobFileSource, Item, ItemFile, SinkronClient, SinkronCollection, collection_CollectionStatus as CollectionStatus, src_ConnectionStatus as ConnectionStatus };
