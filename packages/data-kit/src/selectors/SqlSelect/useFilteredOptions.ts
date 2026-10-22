// Search is isolated in this hook so the select entry can stay focused on
// data-source wiring while Trie-based filtering remains reusable.
import React from 'react';
import type { SelectControlOption } from '../selectControlRuntime';
import { Trie } from './Trie';

export const useFilteredOptions = ({
    defaultSearchQuery,
    options,
}: {
    defaultSearchQuery?: string;
    options: SelectControlOption[];
}) => {
    const [searchText, setSearchText] = React.useState('');
    const [filteredOptions, setFilteredOptions] = React.useState<SelectControlOption[]>([]);
    const [isPending, startTransition] = React.useTransition();

    const trie = React.useMemo(() => {
        const newTrie = new Trie();
        options.forEach((option) => {
            newTrie.insert(String(option.value), option);
            newTrie.insert(String(option.label), option);
        });
        return newTrie;
    }, [options]);

    React.useEffect(() => {
        startTransition(() => {
            if (!searchText) {
                if (defaultSearchQuery) {
                    const results = trie.search(defaultSearchQuery, 10);
                    const uniqueResults = Array.from(new Map(results.map((item) => [item.value, item])).values());
                    setFilteredOptions(
                        uniqueResults.length === 0
                            ? Array.from(new Map(trie.search('', 100).map((item) => [item.value, item])).values())
                            : uniqueResults,
                    );
                } else {
                    const results = trie.search('', 100);
                    setFilteredOptions(Array.from(new Map(results.map((item) => [item.value, item])).values()));
                }
            } else {
                const results = trie.search(searchText, 10);
                setFilteredOptions(Array.from(new Map(results.map((item) => [item.value, item])).values()));
            }
        });
    }, [defaultSearchQuery, searchText, trie]);

    return {
        filteredOptions,
        isPending,
        setSearchText,
    };
};
