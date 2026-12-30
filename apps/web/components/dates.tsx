'use client';

import { t } from '@tickwise/core';
import { Calendar, DateField, DatePicker, Label, RangeCalendar, TimeField } from '@heroui/react';
import { parseDate, parseTime } from '@internationalized/date';

/** A "2026-12-29" date, or nothing if it can't be read. */
const read = (value?: string) => { try { return value ? parseDate(value) : null; } catch { return null; } };

/** A day, typed or picked in the calendar. */
export function DateInput({ label, name = t('Jour'), value, onChange, min, max }: { label?: string; name?: string; value: string; onChange: (value: string) => void; min?: string; max?: string }) {
  return (
    <DatePicker value={read(value)} onChange={(next) => onChange(next?.toString() ?? '')} minValue={read(min)} maxValue={read(max)} isRequired aria-label={label ? undefined : name} className="w-full">
      {label && <Label>{label}</Label>}
      <DateField.Group fullWidth>
        <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
        <DateField.Suffix><DatePicker.Trigger aria-label={t('Ouvrir le calendrier')}><DatePicker.TriggerIndicator /></DatePicker.Trigger></DateField.Suffix>
      </DateField.Group>
      <DatePicker.Popover>
        <Calendar aria-label={label || name} minValue={read(min)} maxValue={read(max)}>
          <Calendar.Header>
            <Calendar.YearPickerTrigger><Calendar.YearPickerTriggerHeading /><Calendar.YearPickerTriggerIndicator /></Calendar.YearPickerTrigger>
            <Calendar.NavButton slot="previous" /><Calendar.NavButton slot="next" />
          </Calendar.Header>
          <Calendar.Grid>
            <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
            <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
          </Calendar.Grid>
          <Calendar.YearPickerGrid><Calendar.YearPickerGridBody>{({ year }) => <Calendar.YearPickerCell year={year} />}</Calendar.YearPickerGridBody></Calendar.YearPickerGrid>
        </Calendar>
      </DatePicker.Popover>
    </DatePicker>
  );
}

/** A period: a first day, then a last one. */
export function RangeInput({ from, to, max, onChange }: { from: string; to: string; max: string; onChange: (from: string, to: string) => void }) {
  const start = read(from), end = read(to);
  return (
    <RangeCalendar aria-label={t('Période')} value={start && end ? { start, end } : null} onChange={(range) => range && onChange(range.start.toString(), range.end.toString())} maxValue={read(max)} defaultFocusedValue={end}>
      <RangeCalendar.Header>
        <RangeCalendar.YearPickerTrigger><RangeCalendar.YearPickerTriggerHeading /><RangeCalendar.YearPickerTriggerIndicator /></RangeCalendar.YearPickerTrigger>
        <RangeCalendar.NavButton slot="previous" /><RangeCalendar.NavButton slot="next" />
      </RangeCalendar.Header>
      <RangeCalendar.Grid>
        <RangeCalendar.GridHeader>{(day) => <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>}</RangeCalendar.GridHeader>
        <RangeCalendar.GridBody>{(date) => <RangeCalendar.Cell date={date} />}</RangeCalendar.GridBody>
      </RangeCalendar.Grid>
      <RangeCalendar.YearPickerGrid><RangeCalendar.YearPickerGridBody>{({ year }) => <RangeCalendar.YearPickerCell year={year} />}</RangeCalendar.YearPickerGridBody></RangeCalendar.YearPickerGrid>
    </RangeCalendar>
  );
}

/** A "10:30" time. */
export function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <TimeField value={value ? parseTime(value) : null} onChange={(next) => onChange(next ? next.toString().slice(0, 5) : '')} hourCycle={24} isRequired fullWidth>
      <Label>{label}</Label>
      <TimeField.Group fullWidth><TimeField.Input>{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input></TimeField.Group>
    </TimeField>
  );
}
