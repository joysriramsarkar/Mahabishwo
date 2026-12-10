import { describe, it, expect } from 'vitest';
import {
  normalizeEvidence,
  classifyEvidence,
  evidenceDomAttributes,
  tagEvidence,
  auditEvidence,
} from '../src/core/evidenceClassification';

describe('Evidence classification (OBS / REC / SIM / MOCK / VIS / UNC)', () => {
  it('normalizes catalog and renderer aliases onto the canonical vocabulary', () => {
    expect(normalizeEvidence('observed')).toBe('OBS');
    expect(normalizeEvidence('reconstructed')).toBe('REC');
    expect(normalizeEvidence('SIM')).toBe('SIM');
    expect(normalizeEvidence('decorative')).toBe('VIS');
    expect(normalizeEvidence('')).toBe('UNC');
  });

  it('classifies procedural swarms as VIS even when they look like catalog data', () => {
    expect(classifyEvidence({ procedural: true, hasRealCoordinates: true })).toBe('VIS');
    expect(classifyEvidence({ boundaryKind: 'approximate_visual' })).toBe('VIS');
  });

  it('distinguishes flow-defined reconstructions from observed catalogue membership', () => {
    expect(classifyEvidence({ flowDefined: true })).toBe('REC');
    expect(classifyEvidence({ boundaryKind: 'watershed' })).toBe('REC');
    expect(classifyEvidence({ boundaryKind: 'catalogue_membership' })).toBe('OBS');
    expect(classifyEvidence({ flowDefined: true, boundaryKind: 'watershed' })).toBe('REC');
    expect(classifyEvidence({ hasRealCoordinates: true, hasMeasurement: true })).toBe('OBS');
    expect(classifyEvidence({})).toBe('UNC');
  });

  it('exposes data-evidence DOM attributes for the inspector', () => {
    expect(evidenceDomAttributes('VIS')['data-evidence']).toBe('VIS');
    expect(evidenceDomAttributes('OBS')['data-evidence-label']).toBe('পর্যবেক্ষণ');
  });

  it('tags geometry without mutating unrelated userData', () => {
    const object = { userData: { seed: 42 } };
    tagEvidence(object, 'VIS');
    expect(object.userData.seed).toBe(42);
    expect(object.userData.evidence).toBe('VIS');
  });

  it('audits VIS geometry presented as scientific data', () => {
    const report = auditEvidence([
      { name: 'swarm', userData: { evidence: 'VIS', scientificClaim: 'OBS' } },
      { name: 'catalog', userData: { evidence: 'OBS' } },
    ]);
    expect(report.byClass.VIS).toBe(1);
    expect(report.mislabeled).toEqual(['swarm']);
  });
});
