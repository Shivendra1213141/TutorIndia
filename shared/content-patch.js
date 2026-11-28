const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const escape = (key) => String(key).replace(/~/g, '~0').replace(/\//g, '~1');
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const safe = (key) => !['__proto__', 'prototype', 'constructor'].includes(key);

/** JSON Patch subset: granular edits rather than sending the complete selected section. */
export function contentDiff(before, after, path = '') {
    if (equal(before, after)) return [];
    if (Array.isArray(before) && Array.isArray(after)) {
        if (before.length === after.length) return before.flatMap((value, i) => contentDiff(value, after[i], `${path}/${i}`));
        let start = 0, end = 0;
        while (start < Math.min(before.length, after.length) && equal(before[start], after[start])) start++;
        while (end < Math.min(before.length, after.length) - start && equal(before[before.length - 1 - end], after[after.length - 1 - end])) end++;
        const operations = [];
        for (let i = before.length - end - 1; i >= start; i--) operations.push({ op: 'remove', path: `${path}/${i}` });
        for (let i = start; i < after.length - end; i++) operations.push({ op: 'add', path: `${path}/${i}`, value: after[i] });
        return operations;
    }
    if (before && after && typeof before === 'object' && typeof after === 'object' && !Array.isArray(before) && !Array.isArray(after)) {
        const operations = Object.keys(before).filter((key) => !own(after, key)).map((key) => ({ op: 'remove', path: `${path}/${escape(key)}` }));
        for (const key of Object.keys(after)) {
            if (!safe(key)) throw new Error('Unsafe content key');
            if (!own(before, key)) operations.push({ op: 'add', path: `${path}/${escape(key)}`, value: after[key] });
            else operations.push(...contentDiff(before[key], after[key], `${path}/${escape(key)}`));
        }
        return operations;
    }
    return [{ op: 'replace', path, value: after }];
}

export function applyContentPatch(value, operations) {
    let result = structuredClone(value);
    for (const operation of operations) {
        if (!['add', 'replace', 'remove'].includes(operation.op) || typeof operation.path !== 'string' || (operation.path && !operation.path.startsWith('/'))) throw new Error('Invalid content operation');
        if (!operation.path) {
            if (operation.op === 'remove') throw new Error('Cannot remove an entire section');
            result = structuredClone(operation.value); continue;
        }
        const parts = operation.path.slice(1).split('/').map((key) => {
            if (/~(?:[^01]|$)/.test(key)) throw new Error('Invalid content path');
            return key.replace(/~1/g, '/').replace(/~0/g, '~');
        });
        if (parts.some((key) => !safe(key))) throw new Error('Unsafe content path');
        let parent = result;
        for (const key of parts.slice(0, -1)) {
            if (!parent || typeof parent !== 'object' || !own(parent, key)) throw new Error('Content path does not exist');
            parent = parent[key];
        }
        const key = parts.at(-1);
        if (!parent || typeof parent !== 'object') throw new Error('Invalid content path');
        if (Array.isArray(parent)) {
            if (!/^(0|[1-9]\d*)$/.test(key)) throw new Error('Invalid array index');
            const index = Number(key);
            if (index > parent.length || (operation.op !== 'add' && index >= parent.length)) throw new Error('Array index is out of range');
            if (operation.op === 'add') parent.splice(index, 0, structuredClone(operation.value));
            else if (operation.op === 'remove') parent.splice(index, 1);
            else parent[index] = structuredClone(operation.value);
        } else {
            if (operation.op !== 'add' && !own(parent, key)) throw new Error('Content path does not exist');
            if (operation.op === 'remove') delete parent[key];
            else parent[key] = structuredClone(operation.value);
        }
    }
    return result;
}
