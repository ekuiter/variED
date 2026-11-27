/**
 * Main entry point for testing.
 * Any settings and code specifically for the test environment go here.
 */

import {configure} from 'enzyme';
import Adapter from '@wojtekmaj/enzyme-adapter-react-17';
import {setIconOptions} from '@fluentui/react';

configure({adapter: new Adapter()});
setIconOptions({disableWarnings: true});
