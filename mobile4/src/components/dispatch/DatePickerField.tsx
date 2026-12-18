import { useMemo, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react-native';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function parseIsoDate(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(value: string): string {
  const date = parseIsoDate(value);
  if (!date) return '';
  return date.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

interface DatePickerFieldProps {
  label: string;
  /** Stored as YYYY-MM-DD. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Earliest selectable date as YYYY-MM-DD. */
  minimumDate?: string;
  /** Latest selectable date as YYYY-MM-DD. */
  maximumDate?: string;
}

/**
 * Tappable date field backed by the same calendar picker UX used by the
 * dispatch scheduling flow. Dates can only be picked from the calendar.
 */
export function DatePickerField({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  minimumDate,
  maximumDate,
}: DatePickerFieldProps) {
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState(() => new Date());
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );

  const minDate = useMemo(() => parseIsoDate(minimumDate), [minimumDate]);
  const maxDate = useMemo(() => parseIsoDate(maximumDate), [maximumDate]);
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const isDisabledDate = (date: Date) =>
    Boolean((minDate && date < minDate) || (maxDate && date > maxDate));

  const weeks = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const dayCount = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + dayCount) / 7) * 7;
    const days = Array.from({ length: cellCount }, (_, index) => {
      const day = index - firstWeekday + 1;
      return day < 1 || day > dayCount ? null : new Date(year, month, day);
    });
    const result: (Date | null)[][] = [];
    for (let index = 0; index < days.length; index += 7) {
      result.push(days.slice(index, index + 7));
    }
    return result;
  }, [visibleMonth]);

  const openPicker = () => {
    const parsed = parseIsoDate(value) ?? today;
    let initial = parsed;
    if (minDate && initial < minDate) initial = minDate;
    if (maxDate && initial > maxDate) initial = maxDate;
    setDraft(initial);
    setVisibleMonth(new Date(initial.getFullYear(), initial.getMonth(), 1));
    setVisible(true);
  };

  const changeMonth = (amount: number) => {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  };

  const selectToday = () => {
    setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setDraft(today);
  };

  const firstVisibleMonth = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth(),
    1,
  );
  const monthIsBeforeMin = Boolean(
    minDate &&
      firstVisibleMonth <= new Date(minDate.getFullYear(), minDate.getMonth(), 1),
  );
  const monthIsAfterMax = Boolean(
    maxDate &&
      firstVisibleMonth >= new Date(maxDate.getFullYear(), maxDate.getMonth(), 1),
  );

  const monthLabel = visibleMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const displayValue = formatDisplayDate(value);
  const todayDisabled = isDisabledDate(today);

  return (
    <>
      <Pressable
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${displayValue || placeholder}`}
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        className="mt-1 h-10 flex-row items-center gap-2 rounded-lg border border-[#dfe3ee] bg-[#dfe1e7] px-3">
        <Text
          numberOfLines={1}
          className={`flex-1 font-lexend text-xs ${
            displayValue ? 'text-ink' : 'text-muted'
          }`}>
          {displayValue || placeholder}
        </Text>
        <ChevronDown size={16} color="#65718c" />
      </Pressable>

      <Modal
        visible={visible}
        animationType="slide"
        onRequestClose={() => setVisible(false)}>
        <View className="flex-1 bg-canvas pt-12">
          <View className="flex-row items-center justify-between px-5 pb-5">
            <View className="flex-1 pr-3">
              <Text className="text-lg font-lexend-bold text-brand">{label}</Text>
              <Text className="mt-1 text-xs font-lexend text-muted">
                Choose a date
              </Text>
            </View>
            <Pressable
              onPress={() => setVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="Close date picker"
              hitSlop={10}>
              <X size={22} color="#14204b" />
            </Pressable>
          </View>

          <View className="mx-4 rounded-2xl border border-[#e6e9f2] bg-white p-4">
            <View className="mb-5 flex-row items-center justify-between">
              <Pressable
                onPress={() => changeMonth(-1)}
                disabled={monthIsBeforeMin}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                accessibilityState={{ disabled: monthIsBeforeMin }}
                className={`h-10 w-10 items-center justify-center rounded-full bg-[#eef1f7] ${
                  monthIsBeforeMin ? 'opacity-40' : ''
                }`}>
                <ChevronLeft size={20} color="#14204b" />
              </Pressable>
              <Text className="text-base font-lexend-semibold text-ink">
                {monthLabel}
              </Text>
              <Pressable
                onPress={() => changeMonth(1)}
                disabled={monthIsAfterMax}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                accessibilityState={{ disabled: monthIsAfterMax }}
                className={`h-10 w-10 items-center justify-center rounded-full bg-[#eef1f7] ${
                  monthIsAfterMax ? 'opacity-40' : ''
                }`}>
                <ChevronRight size={20} color="#14204b" />
              </Pressable>
            </View>

            <View className="mb-3 flex-row justify-end">
              <Pressable
                onPress={selectToday}
                disabled={todayDisabled}
                accessibilityRole="button"
                accessibilityLabel="Select today"
                accessibilityState={{ disabled: todayDisabled }}
                className={`rounded-full bg-[#eef1f7] px-4 py-2 ${
                  todayDisabled ? 'opacity-40' : ''
                }`}>
                <Text className="text-xs font-lexend-semibold text-brand">
                  Today
                </Text>
              </Pressable>
            </View>

            <View className="mb-2 flex-row">
              {WEEKDAYS.map((day, index) => (
                <Text
                  key={`${day}-${index}`}
                  className="flex-1 text-center text-xs font-lexend-semibold text-muted">
                  {day}
                </Text>
              ))}
            </View>
            <View className="gap-1">
              {weeks.map((week, weekIndex) => (
                <View key={`week-${weekIndex}`} className="flex-row">
                  {week.map((date, dayIndex) => {
                    if (!date) {
                      return (
                        <View
                          key={`empty-${weekIndex}-${dayIndex}`}
                          className="h-10 flex-1"
                        />
                      );
                    }
                    const disabled = isDisabledDate(date);
                    const selected =
                      date.getFullYear() === draft.getFullYear() &&
                      date.getMonth() === draft.getMonth() &&
                      date.getDate() === draft.getDate();
                    return (
                      <Pressable
                        key={toIsoDate(date)}
                        onPress={() => setDraft(date)}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityLabel={toIsoDate(date)}
                        accessibilityState={{ selected, disabled }}
                        className={`h-10 flex-1 items-center justify-center rounded-full ${
                          selected
                            ? 'bg-brand'
                            : disabled
                              ? 'opacity-30'
                              : 'bg-transparent'
                        }`}>
                        <Text
                          className={`text-sm font-lexend ${
                            selected ? 'text-white' : 'text-ink'
                          }`}>
                          {date.getDate()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>

          <View className="mt-auto flex-row gap-3 border-t border-line px-4 pb-8 pt-4">
            <Pressable
              onPress={() => setVisible(false)}
              accessibilityRole="button"
              style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
              className="h-12 flex-1 items-center justify-center rounded-xl bg-[#eef1f7]">
              <Text className="font-lexend-semibold text-ink">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onChange(toIsoDate(draft));
                setVisible(false);
              }}
              accessibilityRole="button"
              style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
              className="h-12 flex-1 items-center justify-center rounded-xl bg-brand">
              <Text className="font-lexend-semibold text-white">Set date</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
