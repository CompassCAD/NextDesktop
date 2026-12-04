import { 
    Component, 
    Point, 
    Measure, 
    Circle, 
    Rectangle, 
    Label, 
    Arc, 
    Shape,
    Line,
    Picture,
    componentTypes, 
    Polygon,
    Vector,
    BoundBox
} from "./Component";
import { defaultDrawingLayers, defaultLayerId, hasLayerChanges, type DrawingLayer, type DrawingLayers } from './DrawingLayers'

/** Validate serialized component trees received from recovery files and the clipboard. */
export function isComponentList(value: unknown): value is Component[] {
    if (!Array.isArray(value)) return false;
    return value.every(c => {
        if (!c || typeof c.active !== 'boolean') return false;
        const finite = (...keys: string[]) => keys.every(key => Number.isFinite(c[key]));
        switch (c.type) {
            case componentTypes.point: return finite('x', 'y');
            case componentTypes.picture: return finite('x', 'y') && typeof c.pictureSource === 'string';
            case componentTypes.label: return finite('x', 'y', 'fontSize') && typeof c.text === 'string';
            case componentTypes.shape: return finite('x', 'y') && isComponentList(c.components);
            case componentTypes.polygon: return Array.isArray(c.vectors) &&
                c.vectors.every((p: Vector) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
            case componentTypes.arc: return finite('x1', 'y1', 'x2', 'y2', 'x3', 'y3');
            case componentTypes.line:
            case componentTypes.rectangle:
            case componentTypes.boundBox:
            case componentTypes.measure:
            case componentTypes.circle: return finite('x1', 'y1', 'x2', 'y2');
            default: return false;
        }
    });
}

export class LogicDisplay {
    components: Array<Component>;
    private layerState: DrawingLayers | null = null
    private layersById = new Map<string, { layer: DrawingLayer; index: number }>()

    get layers(): DrawingLayers | null { return this.layerState }

    set layers(value: DrawingLayers | null) {
        this.layerState = value
        this.layersById = new Map(value?.items.map((layer, index) => [layer.id, { layer, index }]))
    }

    getLayer(id = defaultLayerId): DrawingLayer | undefined {
        return this.layersById.get(id)?.layer
    }

    getLayerPaintIndex(id = defaultLayerId): number {
        return this.layersById.get(id)?.index ?? this.layersById.get(defaultLayerId)?.index ?? 0
    }

    componentsInPaintOrder(components = this.components): Component[] {
        const ordered = [...components]
        if ((this.layers?.items.length ?? 0) > 1)
            ordered.sort((a, b) => this.getLayerPaintIndex(a.layerId) - this.getLayerPaintIndex(b.layerId))
        return ordered
    }

    isVisible(component: Component): boolean {
        return component.active !== false && this.getLayer(component.layerId)?.visible !== false
    }

    canSelect(component: Component | undefined): boolean {
        return !!component?.active && this.canEditLayer(component)
    }

    canEditLayer(component: Component): boolean {
        const layer = this.getLayer(component.layerId)
        return !layer || (layer.visible && !layer.locked)
    }

    get canDrawOnActiveLayer(): boolean {
        const layer = this.getLayer(this.layers?.activeId)
        return !layer || (layer.visible && !layer.locked)
    }

    assignActiveLayer(component: Component): void {
        const id = this.layers?.activeId
        if (id && id !== defaultLayerId) component.layerId = id
        else delete component.layerId
    }

    normalizeLayerAssignments(components = this.components, topLevel = true): void {
        for (const component of components) {
            if (!topLevel || !component.layerId || component.layerId === defaultLayerId || !this.getLayer(component.layerId))
                delete component.layerId
            if (component.type === componentTypes.shape)
                this.normalizeLayerAssignments((component as Shape).components, false)
        }
    }

    snapshot(): string {
        return JSON.stringify(hasLayerChanges(this.layers) ? { components: this.components, layers: this.layers } : this.components)
    }

    restoreSnapshot(snapshot: string): void {
        const data = JSON.parse(snapshot)
        this.components = []
        if (this.layers) this.layers = Array.isArray(data) ? defaultDrawingLayers() : data.layers
        this.importJSON(Array.isArray(data) ? data : data.components, this.components, true)
        this.normalizeLayerAssignments()
    }

    constructor() {
        this.components = new Array()
    }
    // init skipped: what does it do anw?
    addComponent(component: Component): boolean {
        if (!this.canDrawOnActiveLayer) return false
        this.assignActiveLayer(component)
        this.components.push(component)
        return true
    }
    uhh_yeah() {
        this.components.push(new Point(-100, -100));
        this.components.push(new Point(100, -100));
        
        var p = new Point(100, 100);
        this.components.push(p);
        
        this.components.push(new Measure(-100, 100, -200, 300));
        
        this.components.push(new Circle(400, 400, 500, 400));
        
        this.components.push(new Rectangle(200, 100, 300, 200));
        
        this.components.push(new Rectangle(300, 200, 400, 100));
        
        this.components.push(new Rectangle(-200, 200, -300, 100));
        
        this.components.push(new Rectangle(-300, 100, -400, 200));
        
        this.components.push(new Measure(200, 250, 400, 250));
        
        this.components.push(new Label(300, -200, "dis is a fucking \"label\""));
        
        this.components.push(new Arc(-400, -200, -500, -200, -300, -200));
        
        var s = new Shape(300, -400);
        s.addComponent(new Rectangle(0,0,100,100));
        s.addComponent(new Arc(100,50,100,0,100,100));
        s.addComponent(new Arc(0,50,0,100,0,0));
        this.components.push(s);
        
        this.components.push(new Circle(-500, 500, -500, 600));
        
        this.components.push(new Rectangle(200, 600, 500, 700));
    }
    exportJSON() {
        return JSON.stringify(this.components);
    }
    importJSON(arrJSON: Component[], parent: Array<Component>, preserveInactive = false) {
        for ( var i = 0; i < arrJSON.length; i++ ) {
            if (!preserveInactive && !arrJSON[i].active)
                continue;
            
            const previousLength = parent.length;
            switch (arrJSON[i].type) {
                case componentTypes.point:
                    const point = arrJSON[i] as Point;
                    parent.push(new Point(point.x, point.y, point.opacity, point.name));
                    break;
                case componentTypes.line:
                    const line = arrJSON[i] as Line;
                    parent.push(new Line(
                        line.x1,
                        line.y1,
                        line.x2,
                        line.y2,
                        line.radius,
                        line.color,
                        line.opacity,
                        line.name,
                        line.rotation
                    ));
                    if (Number.isFinite(line.fixedLength) && line.fixedLength! > 0) (parent[parent.length - 1] as Line).fixedLength = line.fixedLength;
                    break;
                case componentTypes.boundBox: {
                    const box = arrJSON[i] as Rectangle;
                    parent.push(new BoundBox(box.x1, box.y1, box.x2, box.y2, box.name));
                    break;
                }
                case componentTypes.rectangle:
                    const rect = arrJSON[i] as Rectangle;
                    parent.push(new Rectangle(
                        rect.x1,
                        rect.y1,
                        rect.x2,
                        rect.y2,
                        rect.radius,
                        rect.color,
                        rect.opacity,
                        rect.name,
                        rect.rotation
                    ));
                    break;
                case componentTypes.circle:
                    const circle = arrJSON[i] as Circle;
                    parent.push(new Circle(
                        circle.x1,
                        circle.y1,
                        circle.x2,
                        circle.y2,
                        circle.radius,
                        circle.color,
                        circle.opacity,
                        circle.name,
                        circle.rotation
                    ));
                    break;
                case componentTypes.arc:
                    const arc = arrJSON[i] as Arc;
                    parent.push(new Arc(
                        arc.x1,
                        arc.y1,
                        arc.x2,
                        arc.y2,
                        arc.x3,
                        arc.y3,
                        arc.radius,
                        arc.color,
                        arc.opacity,
                        arc.name,
                        arc.rotation
                    ));
                    break;
                case componentTypes.measure:
                    const measure = arrJSON[i] as Measure;
                    parent.push(new Measure(
                        measure.x1,
                        measure.y1,
                        measure.x2,
                        measure.y2,
                        measure.radius,
                        measure.opacity,
                        measure.name,
                        measure.rotation
                    ));
                    break;
                case componentTypes.label:
                    const label = arrJSON[i] as Label;
                    parent.push(new Label(
                        label.x,
                        label.y,
                        label.text,
                        label.fontSize,
                        label.opacity,
                        label.name,
                        label.rotation
                    ));
                    break;
                case componentTypes.shape:
                    const shape = arrJSON[i] as Shape;
                    var s = new Shape(shape.x, shape.y);
                    this.importJSON(shape.components, s.components, preserveInactive);
                    parent.push(s);
                    break;
                case componentTypes.picture:
                    const picture = arrJSON[i] as Picture;
                    parent.push(new Picture(
                        picture.x,
                        picture.y,
                        picture.pictureSource,
                        picture.opacity,
                        picture.name,
                        picture.rotation
                    ));
                    break;
                case componentTypes.polygon:
                    const polygon = arrJSON[i] as Polygon;
                    parent.push(new Polygon(
                        polygon.vectors.map(vector => new Vector(vector.x, vector.y)),
                        polygon.color,
                        polygon.strokeColor,
                        polygon.opacity,
                        polygon.enableStroke,
                        polygon.name,
                        polygon.rotation
                    ))
            }
            if (parent.length > previousLength) {
                const added = parent[parent.length - 1];
                if (preserveInactive && arrJSON[i].active === false) added.active = false;
                for (const key of ['groupId', 'groupName', 'imageScale', 'rotation', 'color', 'radius', 'opacity', 'name', 'layerId'] as const) {
                    if (arrJSON[i][key] !== undefined) Object.assign(added, { [key]: arrJSON[i][key] });
                }
            }
        }
    }
}
