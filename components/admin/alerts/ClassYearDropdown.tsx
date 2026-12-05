import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

interface ClassYearDropdownProps {
  value: string;
  onChange: (value: string) => void;
  /** Value used to represent all classes (e.g. 'All' or 'all') */
  allValue?: string;
  /** Display label for the all-classes option */
  allLabel?: string;
  /** Extra class years dynamically discovered from the student roster */
  detectedYears?: string[];
  /** Optional modal heading */
  modalTitle?: string;
}

/**
 * Reusable unlimited-year Class Filter Dropdown.
 * - Includes "All Classes" + all years detected from the live database + a wide scrollable range
 * - Allows typing ANY custom year (past or future, unlimited) in the search box and selecting it immediately
 */
export function ClassYearDropdown({
  value,
  onChange,
  allValue = 'All',
  allLabel = 'All Classes',
  detectedYears = [],
  modalTitle = 'Select Class Year',
}: ClassYearDropdownProps) {
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');

  const isAllSelected = String(value).toLowerCase() === String(allValue).toLowerCase();
  const displayLabel = isAllSelected ? allLabel : `Class ${value}`;

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const yearSet = new Set<string>();

    // Include any years present in the database roster
    detectedYears.forEach((yr) => {
      const cleaned = String(yr || '').trim();
      if (cleaned && cleaned !== '—') {
        yearSet.add(cleaned);
      }
    });

    // Include currently selected value if it's a custom year
    if (!isAllSelected && String(value).trim()) {
      yearSet.add(String(value).trim());
    }

    // Generate a broad baseline range (2020 through currentYear + 25)
    const startYear = Math.min(2020, currentYear - 6);
    const endYear = currentYear + 25;
    for (let y = startYear; y <= endYear; y++) {
      yearSet.add(String(y));
    }

    const sortedYears = Array.from(yearSet).sort((a, b) => {
      const numA = Number(a);
      const numB = Number(b);
      if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
        return numA - numB;
      }
      return a.localeCompare(b);
    });

    return [allValue, ...sortedYears];
  }, [detectedYears, allValue, isAllSelected, value]);

  const trimmedSearch = searchText.trim();

  const filteredOptions = useMemo(() => {
    if (!trimmedSearch) return yearOptions;
    const q = trimmedSearch.toLowerCase();
    return yearOptions.filter((opt) => {
      if (opt === allValue) {
        return allLabel.toLowerCase().includes(q) || 'all'.includes(q);
      }
      return opt.toLowerCase().includes(q) || `class ${opt}`.toLowerCase().includes(q);
    });
  }, [yearOptions, trimmedSearch, allValue, allLabel]);

  // Allow picking any custom year even if outside the pre-generated range (unlimited years)
  const sanitizedCustomYear = trimmedSearch.replace(/^class\s*/i, '').trim();
  const isCustomYearCandidate =
    /^\d{4}$/.test(sanitizedCustomYear) && !yearOptions.includes(sanitizedCustomYear);

  const handleSelect = (selected: string) => {
    onChange(selected);
    setSearchText('');
    setOpen(false);
  };

  return (
    <>
      <TouchableOpacity
        style={styles.trigger}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <View style={styles.triggerLeft}>
          <View style={styles.triggerIconWrap}>
            <MaterialCommunityIcons name="school-outline" size={16} color="#4F46E5" />
          </View>
          <Text style={styles.triggerText} numberOfLines={1}>
            {displayLabel}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-down" size={20} color="#64748B" />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalSheet}
            activeOpacity={1}
            onPress={() => {}}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{modalTitle}</Text>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={styles.closeBtn}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBox}>
              <MaterialCommunityIcons name="magnify" size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search or type year (e.g. 2030)"
                placeholderTextColor="#94A3B8"
                value={searchText}
                onChangeText={setSearchText}
                keyboardType="default"
                autoCorrect={false}
              />
              {searchText.length > 0 && (
                <TouchableOpacity onPress={() => setSearchText('')}>
                  <MaterialCommunityIcons name="close-circle" size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {isCustomYearCandidate && (
              <TouchableOpacity
                style={styles.customYearBtn}
                onPress={() => handleSelect(sanitizedCustomYear)}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="plus-circle-outline" size={18} color="#4F46E5" />
                <Text style={styles.customYearBtnText}>
                  Select Class {sanitizedCustomYear}
                </Text>
              </TouchableOpacity>
            )}

            <FlatList
              data={filteredOptions}
              keyExtractor={(item) => item}
              style={styles.optionList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  Enter any 4-digit year (e.g., 2030) to select it.
                </Text>
              }
              renderItem={({ item }) => {
                const isSelected = String(item).toLowerCase() === String(value).toLowerCase();
                const isAll = item === allValue;
                const label = isAll ? allLabel : `Class ${item}`;
                const hasStudents = !isAll && detectedYears.includes(item);

                return (
                  <TouchableOpacity
                    style={[styles.optionRow, isSelected && styles.optionRowActive]}
                    onPress={() => handleSelect(item)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.optionLeft}>
                      <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                        {label}
                      </Text>
                      {hasStudents && (
                        <View style={styles.activeCohortBadge}>
                          <Text style={styles.activeCohortBadgeText}>Active</Text>
                        </View>
                      )}
                    </View>
                    {isSelected && (
                      <MaterialCommunityIcons name="check-circle" size={18} color="#4F46E5" />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  triggerIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '72%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    padding: 0,
  },
  customYearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  customYearBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4F46E5',
  },
  optionList: {
    maxHeight: 320,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  optionRowActive: {
    backgroundColor: '#EEF2FF',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  optionTextActive: {
    color: '#4F46E5',
    fontWeight: '900',
  },
  activeCohortBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeCohortBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 12.5,
    color: '#94A3B8',
    paddingVertical: 18,
    fontWeight: '600',
  },
});
