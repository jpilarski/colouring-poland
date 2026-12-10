import React, { Fragment } from 'react';
import { NavLink, Redirect } from 'react-router-dom';
import Confetti from 'canvas-confetti';
import _ from 'lodash';

import { apiPost } from '../../../api';
import { sendBuildingUpdate } from '../../../api';
import ErrorBox from '../../../components/error-box';
import InfoBox from '../../../components/info-box';
import { compareObjects } from '../../../helpers';
import { Building, BuildingEdits, BuildingUserAttributes, UserVerified } from '../../../models/building';
import { BuildingMapTileset } from '../../../config/tileserver-config';
import { User } from '../../../models/user';

import ContainerHeader from './container-header';
import { CategoryViewProps, CopyProps } from '../containers/category-view-props';
import { CopyControl } from './copy-control';
import { ViewEditControl } from './view-edit-control';

import './data-container.css';
import { dataFields } from '../../../config/data-fields-config';

import { EditHistoryLatest } from '../history/edit-history-latest';
import { LanguageContext } from '../../../i18n';

interface DataContainerProps {
    title: string;
    cat: string;
    intro: string;
    help: string;
    inactive?: boolean;

    user?: User;
    mode: 'view' | 'edit';
    building?: Building;
    user_verified?: any;
    onBuildingUpdate: (buildingId: number, updatedData: Building) => void;
    onUserVerifiedUpdate: (buildingId: number, updatedData: UserVerified) => void;

    mapColourScale: BuildingMapTileset;
    onMapColourScale: (x: BuildingMapTileset) => void;
}

interface DataContainerState {
    error: string | undefined;
    copying: boolean;
    keys_to_copy: { [key: string]: boolean };
    currentBuildingId: number | undefined;
    currentBuildingRevisionId: string | undefined;
    currentCategory: string | undefined;
    buildingEdits: BuildingEdits;
}

export type DataContainerType = React.ComponentType<DataContainerProps>;

/**
 * Shared functionality for view/edit forms
 *
 * See React Higher-order-component docs for the pattern
 * - https://reactjs.org/docs/higher-order-components.html
 *
 * @param WrappedComponent
 */
const withCopyEdit: (wc: React.ComponentType<CategoryViewProps>) => DataContainerType = (WrappedComponent: React.ComponentType<CategoryViewProps>) => {
    return class DataContainer extends React.Component<DataContainerProps, DataContainerState> {
        static contextType = LanguageContext;
        context!: React.ContextType<typeof LanguageContext>;

        constructor(props) {
            super(props);

            this.state = {
                error: undefined,
                copying: false,
                keys_to_copy: {},
                buildingEdits: {},
                currentBuildingId: undefined,
                currentBuildingRevisionId: undefined,
                currentCategory: undefined
            };

            this.handleChange = this.handleChange.bind(this);
            this.handleReset = this.handleReset.bind(this);
            this.handleSubmit = this.handleSubmit.bind(this);
            this.handleVerify = this.handleVerify.bind(this);
            this.handleSaveAdd = this.handleSaveAdd.bind(this);
            this.handleSaveChange = this.handleSaveChange.bind(this);

            this.toggleCopying = this.toggleCopying.bind(this);
            this.toggleCopyAttribute = this.toggleCopyAttribute.bind(this);
            this.syncSectionHeaderHeight = this.syncSectionHeaderHeight.bind(this);
        }

        private sectionRef = React.createRef<HTMLElement>();

        componentDidMount() {
            this.syncSectionHeaderHeight();
            window.addEventListener('resize', this.syncSectionHeaderHeight);
        }

        componentDidUpdate() {
            this.syncSectionHeaderHeight();
        }

        componentWillUnmount() {
            window.removeEventListener('resize', this.syncSectionHeaderHeight);
        }

        syncSectionHeaderHeight() {
            const sectionEl = this.sectionRef.current;
            if (!sectionEl) return;
            const headerEl = sectionEl.querySelector('.section-header') as HTMLElement | null;
            if (!headerEl) return;
            const height = Math.ceil(headerEl.getBoundingClientRect().height);
            if (height > 0) {
                sectionEl.style.setProperty('--section-header-height', `${height}px`);
            }
        }

        static getDerivedStateFromProps(props: DataContainerProps, state: DataContainerState): Partial<DataContainerState> | null {
            const newBuildingId = props.building == undefined ? undefined : props.building.lokalizacja_id_budynku;
            const newBuildingRevisionId = props.building == undefined ? undefined : props.building.revision_id;
            const newCategory = props.cat;

            const categoryKeys = {};
            const blackListedKeys = [];
            for (let key in dataFields) {
                let fieldName = props.building == undefined ? undefined : props.building[key];
                if (dataFields[key].category == props.cat && fieldName != null && !blackListedKeys.includes(key)) {
                    categoryKeys[key] = true;
                }
                if (props.cat == 'team' && fieldName != null && !blackListedKeys.includes(key)) {
                    categoryKeys[key] = true;
                }
            }

            const buildingChanged = newBuildingId !== state.currentBuildingId;
            const revisionChanged = Number(newBuildingRevisionId || 0) > Number(state.currentBuildingRevisionId || 0);
            const categoryChanged = newCategory !== state.currentCategory;

            if (buildingChanged || revisionChanged || categoryChanged) {
                return {
                    error: buildingChanged ? undefined : state.error,
                    copying: false,
                    keys_to_copy: categoryKeys,
                    buildingEdits: (buildingChanged || revisionChanged) ? {} : state.buildingEdits,
                    currentBuildingId: newBuildingId,
                    currentBuildingRevisionId: newBuildingRevisionId,
                    currentCategory: newCategory
                };
            }

            return null;
        }

        /**
         * Enter or exit "copying" state - allow user to select attributes to copy
         */
        toggleCopying() {
            this.setState({
                copying: !this.state.copying
            });
        }

        /**
         * Keep track of data to copy (accumulate while in "copying" state)
         *
         * @param {string} key
         */
        toggleCopyAttribute(key: string) {
            const keys = { ...this.state.keys_to_copy };
            if (this.state.keys_to_copy[key]) {
                delete keys[key];
            } else {
                keys[key] = true;
            }
            this.setState({
                keys_to_copy: keys
            });
        }

        isEdited() {
            // check if the edits object has any fields
            return !_.isEmpty(this.state.buildingEdits);
        }

        clearEdits() {
            this.setState({
                buildingEdits: {}
            });
        }

        getEditedBuilding() {
            if (this.isEdited()) {
                return Object.assign({}, this.props.building, this.state.buildingEdits);
            } else {
                return { ...this.props.building };
            }
        }

        updateBuildingState(key: string, value: any) {
            const newBuilding = this.getEditedBuilding();
            newBuilding[key] = value;
            const [forwardPatch] = compareObjects(this.props.building, newBuilding);

            this.setState({
                buildingEdits: forwardPatch
            });
        }

        /**
         * Handle update directly
         * - e.g. as callback from MultiTextInput where we set a list of strings
         *
         * @param {String} name
         * @param {*} value
         */
        handleChange(name: string, value: any) {
            this.updateBuildingState(name, value);
        }

        handleReset() {
            this.clearEdits();
        }

        async doSubmit(edits: Partial<Building & BuildingUserAttributes>) {
            this.setState({ error: undefined });

            try {
                const buildingUpdate = await sendBuildingUpdate(this.props.building.lokalizacja_id_budynku, edits);
                const updatedBuilding = Object.assign({}, this.props.building, buildingUpdate);
                this.props.onBuildingUpdate(this.props.building.lokalizacja_id_budynku, updatedBuilding);
            } catch (error) {
                this.setState({ error });
            }
        }

        async handleSubmit(event) {
            event.preventDefault();

            this.doSubmit(this.state.buildingEdits);
        }

        async handleSaveAdd(slug: string, newItem: any) {
            if (this.props.building[slug] != undefined && !Array.isArray(this.props.building[slug])) {
                this.setState({ error: this.context.t('common.errors.unexpected') });
                console.error(`Trying to add a new item to a field (${slug}) which is not an array`);
                return;
            }

            if (this.isEdited()) {
                this.setState({ error: this.context.t('buildings.dataContainer.unsavedAddError') });
                return;
            }

            const edits = {
                [slug]: [...(this.props.building[slug] ?? []), newItem]
            };

            this.doSubmit(edits);
        }

        async handleSaveChange(slug: string, value: any) {
            if (this.isEdited()) {
                this.setState({ error: this.context.t('buildings.dataContainer.unsavedChangeError') });
                return;
            }

            const edits = {
                [slug]: value
            };

            this.doSubmit(edits);
        }

        async handleVerify(slug: string, verify: boolean, x: number, y: number) {
            const verifyPatch = {};
            if (verify) {
                verifyPatch[slug] = this.props.building[slug];
            } else {
                verifyPatch[slug] = null;
            }

            try {
                const data = await apiPost(
                    `/api/buildings/${this.props.building.lokalizacja_id_budynku}/verify.json`,
                    verifyPatch
                );

                if (data.error) {
                    this.setState({ error: data.error });
                } else {
                    if (verify) {
                        Confetti({
                            angle: 60,
                            disableForReducedMotion: true,
                            particleCount: 200,
                            ticks: 300,
                            origin: { x, y },
                            zIndex: 2000
                        });
                    }
                    this.props.onUserVerifiedUpdate(this.props.building.lokalizacja_id_budynku, data);
                }
            } catch (err) {
                this.setState({ error: err });
            }

        }

        render() {
            const { t } = this.context;
            const currentBuilding = this.getEditedBuilding();

            const values_to_copy = {};
            for (const key of Object.keys(this.state.keys_to_copy)) {
                values_to_copy[key] = currentBuilding[key];
            }
            const data_string = JSON.stringify(values_to_copy);
            const copy: CopyProps = {
                copying: this.state.copying,
                toggleCopying: this.toggleCopying,
                toggleCopyAttribute: this.toggleCopyAttribute,
                copyingKey: (key: string) => this.state.keys_to_copy[key]
            };

            const headerBackLink = `/${this.props.mode}/categories${this.props.building != undefined ? `/${this.props.building.lokalizacja_id_budynku}` : ''}`;
            const edited = this.isEdited();

            return (
                <section
                    ref={this.sectionRef}
                    id={this.props.cat}
                    className="data-section">
                    <ContainerHeader
                        cat={this.props.cat}
                        title={this.props.title}
                    >
                        {
                            this.props.help && !copy.copying ?
                                <a
                                    className="icon-button help"
                                    title={t('common.actions.findOutMore')}
                                    href={this.props.help}>
                                    {t('common.actions.about')}
                                </a>
                                : null
                        }
                        {
                            this.props.building != undefined && !this.props.inactive ?
                                <>
                                    <CopyControl
                                        cat={this.props.cat}
                                        data_string={data_string}
                                        copying={copy.copying}
                                        toggleCopying={copy.toggleCopying}
                                    />
                                    {
                                        !copy.copying ?
                                            <>
                                                <NavLink
                                                    className="icon-button history"
                                                    to={`/${this.props.mode}/${this.props.cat}/${this.props.building.lokalizacja_id_budynku}/history`}
                                                >{t('buildings.dataContainer.editHistory')}</NavLink>
                                                <ViewEditControl
                                                    cat={this.props.cat}
                                                    mode={this.props.mode}
                                                    building={this.props.building}
                                                />
                                            </>
                                            :
                                            null
                                    }
                                </>
                                : null
                        }
                    </ContainerHeader>
                    <div className="section-body">
                        <InfoBox>
                            {this.props.intro}{this.props.intro ? ' ' : ''}
                            {(this.props.cat !== 'community') ?
                                t('buildings.dataContainer.helpUsPrompt')
                                :
                                ''
                            }
                        </InfoBox>
                        <EditHistoryLatest
                            building={this.props.building}
                        />
                        {
                            this.props.inactive ?
                                <Fragment>
                                    <WrappedComponent
                                        intro={this.props.intro}
                                        building={this.props.building}
                                        mode={this.props.mode}
                                        edited={false}
                                        copy={copy}
                                        onChange={undefined}
                                        onVerify={undefined}
                                        onSaveAdd={undefined}
                                        onSaveChange={undefined}
                                        user_verified={[]}
                                        mapColourScale={undefined}
                                        onMapColourScale={undefined}
                                    />
                                </Fragment> :
                                this.props.building != undefined ?
                                    <form
                                        action={`/edit/${this.props.cat}/${this.props.building.lokalizacja_id_budynku}`}
                                        method="POST"
                                        onSubmit={this.handleSubmit}>
                                        {/* this disabled button prevents form submission on enter - see https://stackoverflow.com/a/51507806/1478817 */}
                                        <button type="submit" disabled style={{ display: 'none' }}></button>
                                        {
                                            (this.props.mode === 'edit' && !this.props.inactive) ?
                                                <div className='edit-bar'>
                                                    {this.state.error && <ErrorBox msg={this.state.error} />}
                                                    {
                                                        this.props.cat !== 'like' && // special-case for likes
                                                        <div className="buttons-container with-space">
                                                            <button
                                                                type="submit"
                                                                className="btn btn-primary"
                                                                disabled={!edited}
                                                                aria-disabled={!edited}
                                                            >
                                                                {t('buildings.dataContainer.saveEdits')}
                                                            </button>
                                                            {
                                                                edited ?
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-warning"
                                                                        onClick={this.handleReset}
                                                                    >
                                                                        {t('buildings.dataContainer.discardEdits')}
                                                                    </button> :
                                                                    null
                                                            }
                                                        </div>

                                                    }
                                                </div>
                                                : null
                                        }
                                        <hr />
                                        <WrappedComponent
                                            intro={this.props.intro}
                                            building={currentBuilding}
                                            mode={this.props.mode}
                                            edited={edited}
                                            copy={copy}
                                            onChange={this.handleChange}
                                            onVerify={this.handleVerify}
                                            onSaveAdd={this.handleSaveAdd}
                                            onSaveChange={this.handleSaveChange}
                                            user_verified={this.props.user_verified}
                                            user={this.props.user}
                                            mapColourScale={this.props.mapColourScale}
                                            onMapColourScale={this.props.onMapColourScale}
                                        />
                                    </form> :
                                    <InfoBox msg={t('buildings.dataContainer.selectBuilding')}></InfoBox>
                        }
                        <hr />
                    </div>

                </section>
            );
        }
    };
};

export default withCopyEdit;
