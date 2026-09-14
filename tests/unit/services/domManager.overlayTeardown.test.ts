import { describe, expect, it } from '@jest/globals';
import { DOMManager } from '../../../src/services/DOMManager';
import { DomIds } from '../../../src/constants/strings';

/**
 * Teardown has to cover every element an engine appends to the overlay, and it has
 * to cover both engines. A canvas bitmap that survives a clear keeps showing the
 * last good frame, which makes a failed render look like a successful one.
 */
describe('DOMManager overlay teardown', () => {
    const build = () => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const domManager = new DOMManager({ container });
        return { domManager, container, elements: domManager.getElements() };
    };

    const seedOverlay = (elements: ReturnType<DOMManager['getElements']>, container: HTMLElement) => {
        [
            DomIds.ChoroplethGroup, DomIds.CirclesGroup1, DomIds.CirclesGroup2,
            DomIds.CircleLabelsGroup, DomIds.H3HexbinsGroup, DomIds.CircleEffectsDefs,
            DomIds.ChoroplethHitLayer, DomIds.CirclesHitLayer
        ].forEach(id => elements.svg.append('g').attr('id', id));

        // The circle canvas lives in the overlay container; the choropleth canvas
        // attaches to the OpenLayers viewport instead.
        const circlesCanvas = document.createElement('canvas');
        circlesCanvas.id = DomIds.CirclesCanvas;
        elements.svgContainer.appendChild(circlesCanvas);

        const viewport = document.createElement('div');
        viewport.className = 'ol-viewport';
        const choroplethCanvas = document.createElement('canvas');
        choroplethCanvas.id = DomIds.ChoroplethCanvas;
        viewport.appendChild(choroplethCanvas);
        container.appendChild(viewport);
    };

    it('clears every overlay group the engines create, including the hexbin group', () => {
        const { domManager, container, elements } = build();
        seedOverlay(elements, container);

        domManager.clearOverlayGroups();

        [
            DomIds.ChoroplethGroup, DomIds.CirclesGroup1, DomIds.CirclesGroup2,
            DomIds.CircleLabelsGroup, DomIds.H3HexbinsGroup, DomIds.CircleEffectsDefs,
            DomIds.ChoroplethHitLayer, DomIds.CirclesHitLayer
        ].forEach(id => {
            expect(elements.svgOverlay.querySelector(`#${id}`)).toBeNull();
        });
    });

    it('clearOverlayGraphics removes canvas bitmaps as well as svg groups', () => {
        const { domManager, container, elements } = build();
        seedOverlay(elements, container);

        domManager.clearOverlayGraphics();

        expect(elements.svgOverlay.querySelector(`#${DomIds.H3HexbinsGroup}`)).toBeNull();
        expect(container.querySelector(`#${DomIds.CirclesCanvas}`)).toBeNull();
        expect(container.querySelector(`#${DomIds.ChoroplethCanvas}`)).toBeNull();
    });

    it('removeCanvas reaches a canvas attached to the map viewport', () => {
        const { domManager, container, elements } = build();
        seedOverlay(elements, container);

        domManager.removeCanvas(DomIds.ChoroplethCanvas);

        expect(container.querySelector(`#${DomIds.ChoroplethCanvas}`)).toBeNull();
        expect(container.querySelector(`#${DomIds.CirclesCanvas}`)).not.toBeNull();
    });

    it('leaves the export button icon alone', () => {
        const { domManager, container, elements } = build();
        seedOverlay(elements, container);

        domManager.clearOverlayGraphics();

        expect(elements.exportButton.querySelectorAll('path').length).toBe(2);
    });
});
