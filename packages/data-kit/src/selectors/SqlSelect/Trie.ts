class TrieNode {
    children: Map<string, TrieNode>;
    isEndOfWord: boolean;
    data: any[];

    constructor() {
        this.children = new Map();
        this.isEndOfWord = false;
        this.data = [];
    }
}

export class Trie {
    root: TrieNode;

    constructor() {
        this.root = new TrieNode();
    }

    insert(key: string, dataItem: any) {
        let node = this.root;
        // Case insensitive
        const word = String(key).toLowerCase();

        for (const char of word) {
            if (!node.children.has(char)) {
                node.children.set(char, new TrieNode());
            }
            node = node.children.get(char)!;
        }
        node.isEndOfWord = true;
        node.data.push(dataItem);
    }

    // Returns all data items that match the prefix
    search(prefix: string, limit: number = 100): any[] {
        let node = this.root;
        const word = String(prefix).toLowerCase();

        for (const char of word) {
            if (!node.children.has(char)) {
                return [];
            }
            node = node.children.get(char)!;
        }

        return this.collectAll(node, limit);
    }

    private collectAll(node: TrieNode, limit: number): any[] {
        let results: any[] = [];

        if (node.isEndOfWord) {
            results.push(...node.data);
        }

        if (results.length >= limit) return results;

        for (const child of node.children.values()) {
            if (results.length >= limit) break;
            const childResults = this.collectAll(child, limit - results.length);
            results.push(...childResults);
        }
        return results;
    }
}
