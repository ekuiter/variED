/**
 * A Fabric dialog for renaming a feature.
 */

import React from 'react';
import i18n from '../../i18n';
import {TextFieldDialog} from '../../helpers/Dialog';
import FeatureComponent, {FeatureComponentProps} from './FeatureComponent';
import {Feature} from '../../modeling/types';
import {OnSetFeatureNameFunction} from '../../store/types';
import {preconditions} from '../../modeling/preconditions';

type Props = FeatureComponentProps & {
    isOpen: boolean,
    onDismiss: () => void,
    onSetFeatureName: OnSetFeatureNameFunction
};

export default class extends FeatureComponent()<Props> {
    renderIfFeature(feature: Feature) {
        return (
            <TextFieldDialog
                isOpen={this.props.isOpen}
                onDismiss={this.props.onDismiss}
                title={i18n.t('overlays.featureRenameDialog.title')}
                submitText={i18n.t('overlays.featureRenameDialog.rename')}
                defaultValue={feature.name}
                textFieldProps={{
                    onGetErrorMessage: value => !value.trim()
                        ? i18n.t('overlays.featureRenameDialog.empty')
                        : !this.props.featureModel.isFeatureNameAvailable(value.trim(), feature.ID)
                            ? i18n.t('overlays.featureRenameDialog.duplicate') : ''
                }}
                onSubmit={newFeatureName => {
                    newFeatureName = newFeatureName.trim();
                    if (!preconditions.featureDiagram.feature.setName(
                        feature.ID, this.props.featureModel, newFeatureName))
                        return false;
                    if (feature.name !== newFeatureName)
                        this.props.onSetFeatureName({featureID: feature.ID, name: newFeatureName});
                    return undefined;
                }}/>
        );
    }
}
