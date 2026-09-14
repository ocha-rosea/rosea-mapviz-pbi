import { describe, it, expect } from '@jest/globals';
// @ts-ignore
import { HumanitarianMapVizFormattingSettingsModel } from '../../../src/settings';
// @ts-ignore
import { OptionsService } from '../../../src/services/OptionsService';

describe('OptionsService.getChoroplethOptions', () => {
  it('switches boundary field based on source', () => {
    const model = new HumanitarianMapVizFormattingSettingsModel();
    model.ChoroplethVisualCardSettings.choroplethLocationBoundarySettingsGroup.boundaryDataSource.value = { value: 'geoboundaries', displayName: 'g' };
    model.ChoroplethVisualCardSettings.choroplethLocationBoundarySettingsGroup.boundaryIdField.value = { value: 'shapeID' } as any;
    let o = OptionsService.getChoroplethOptions(model);
    expect(o.locationPcodeNameId).toBe('shapeID');
    model.ChoroplethVisualCardSettings.choroplethLocationBoundarySettingsGroup.boundaryDataSource.value = { value: 'custom', displayName: 'c' };
    model.ChoroplethVisualCardSettings.choroplethLocationBoundarySettingsGroup.customBoundaryIdField.value = 'customKey';
    o = OptionsService.getChoroplethOptions(model);
    expect(o.locationPcodeNameId).toBe('customKey');
  });
});

describe('OptionsService.getMapToolsOptions', () => {
  it('reads the publisher export button setting', () => {
    const model = new HumanitarianMapVizFormattingSettingsModel();
    model.mapToolsVisualCardSettings.showExportButton.value = false;
    const options = OptionsService.getMapToolsOptions(model);
    expect(options.showExportButton).toBe(false);
  });
});