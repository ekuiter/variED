## variED

This repository is the revived original variED implementation. It retains the
optimistic Clojure collaboration kernel and also provides a simpler serialized
locking mode. Feature-model I/O is backed by
[FeatJAR](https://github.com/FeatureIDE/FeatJAR).

![variED running on desktop device](https://s3.eu-central-1.amazonaws.com/de.ovgu.spldev.varied/varied.png)

[![Deploy to Heroku](https://www.herokucdn.com/deploy/button.svg)](https://heroku.com/deploy?template=https://github.com/ekuiter/variED/tree/build) [![Deploy to Amazon AWS](https://s3.eu-central-1.amazonaws.com/de.ovgu.spldev.varied/awsdeploy.png)](https://console.aws.amazon.com/elasticbeanstalk/?region=eu-central-1#/newApplication?applicationName=variED&platform=Tomcat%208.5%20with%20Java%208%20running%20on%2064bit%20Amazon%20Linux&sourceBundleUrl=https%3A%2F%2Fs3.eu-central-1.amazonaws.com%2Fde.ovgu.spldev.varied%2Fserver.war&environmentType=SingleInstance&tierName=WebServer)

[![Build Status](https://travis-ci.com/ekuiter/variED.svg?branch=master)](https://travis-ci.com/ekuiter/variED)
[![DOI](https://zenodo.org/badge/144635700.svg)](https://zenodo.org/badge/latestdoi/144635700)

**What?** variED (the **vari**ability **ed**itor) is a research prototype for viewing, editing and analyzing feature models that supports real-time collaboration.

**Why?** In software product line engineering, a team of developers and other stakeholders may be involved in the feature modeling process. To facilitate live, light-weight editing, a real-time editing platform similar to Google Docs or Overleaf may be useful. This enables various use cases, such as sharing and editing feature models or teaching feature model concepts.

**How?** variED relies on a client-server architecture where the client is implemented in TypeScript and the server in Java. It requires Java 21 or newer and includes an embedded Jetty server. variED can either serialize edits with a traditional server-side lock (the default) or use optimistic real-time collaboration based on a modification of the *multi-version multi-display* (MVMD) technique ([Chen 2001](http://www.ict.griffith.edu.au/david/Thesis.pdf), [Sun and Chen 2002](https://dl.acm.org/citation.cfm?doid=505151.505152)).

**Who?** This project is a research effort of the [DBSE working group](http://www.dbse.ovgu.de/) and has been supported by [pure-systems](https://www.pure-systems.com/news/gosplc). It is released under the [LGPL v3 license](LICENSE.txt). [Contact me](mailto:kuiter@ovgu.de) (the main developer) if you have any questions. You can also leave some [feedback](https://goo.gl/forms/uUJmj68FYir9vEI13) if you like to.

**Detailed resources** are available about ...

- ... conceptual foundations: [SE'23 slides](https://github.com/ekuiter/variED-meta/blob/master/se23-slides.pdf), [**EMSE '21 paper**](https://github.com/ekuiter/variED-meta/blob/master/emse21.pdf), [**SPLC '19 paper**](https://github.com/ekuiter/variED-meta/blob/master/splc19-foundations.pdf) + [slides](https://github.com/ekuiter/variED-meta/blob/master/splc19-foundations-slides.pdf), [**Bachelor thesis**](https://github.com/ekuiter/variED-meta/blob/master/thesis.pdf) + [slides](https://github.com/ekuiter/variED-meta/blob/master/thesis-slides.pdf), [FOSD '19 slides](https://github.com/ekuiter/variED-meta/blob/master/fosd19-slides.pdf)
- ... implementation details: [**Tutorial**](https://github.com/ekuiter/variED-meta/blob/master/splc19-foundations-artifact.pdf), [API documentation](API.md), [generated kernel and server documentation](https://ekuiter.github.io/variED/)
- ... [evaluation results](https://github.com/ekuiter/variED-meta/tree/master/evaluation) (questionnaire and anonymized responses)

### Getting Started

We provide different ways to get started using variED.

#### Deploy to the Cloud

Using the buttons above, you can simply deploy variED to a number of cloud
service providers.

- **Heroku**: Just click the deploy button and register for a free account. This is the fastest way to get started using variED.
- **Amazon AWS**: Using the deploy button, you can deploy to AWS Elastic Beanstalk. In the background, this creates an Amazon EC2 instance. For new accounts, Amazon offers a 1-year free plan. For *Application code*, choose *Upload your code* and *Upload*, then confirm again with *Upload*, *Review and launch* and *Create app*. After the app is set up (this can take a few minutes), the EC2 instance has to be configured to allow inbound traffic on port 8080 for the WebSockets to work. To do that, switch to the EC2 console, then go to *Network & Security > Security Groups*, select your new application, then *Inbound*, *Edit* and *Add Rule*. Create a *Custom TCP Rule* for *Port Range* *8080* and *Save*. Now you can access the app on port 8080 (e.g., `http://…eu-central-1.elasticbeanstalk.com:8080/`).

#### Manual Build

The only system dependency required for building is JDK 21 or newer. Clone the
FeatJAR submodule along with the repository:

```sh
git clone --recurse-submodules <repository-url>
# For an existing clone:
git submodule update --init --recursive
```

Gradle, Node 20, npm, and the project's Leiningen launcher are managed by the
repository's build scripts.

- `./gradlew build` performs a clean production build and runs all kernel,
  client, and server tests. Runnable archives are written to `build/server.zip`
  and `build/server.tar`.
- `./gradlew :server:run` runs the complete application on
  `http://localhost:8080`.
- `npm start` inside `client` runs the development client on
  `http://localhost:3000`; run the server separately for its WebSocket API.
- The default kernel is `locking`. Set `VARIED_KERNEL=collaborative` (or the Java
  system property `-Dvaried.kernel=collaborative`) to use the original optimistic
  collaboration kernel. The values `locking` and `collaborative` are supported.
- you can deploy to Heroku by running this with the
  [Heroku CLI](https://devcenter.heroku.com/articles/heroku-cli) installed:
  ```
  heroku create
  heroku buildpacks:add heroku/nodejs
  heroku buildpacks:add heroku/gradle
  git push heroku master
  ```
  
Also, if you are on Windows and receive the message `leiningen-2.8.3-standalone.jar can not be found`, you may need to run `lein self-install` within the `kernel` directory and try again.

### Implementation

![variED architecture](https://s3.eu-central-1.amazonaws.com/de.ovgu.spldev.varied/architecture.svg)

The server and client use the same Clojure kernel facade. Its interchangeable
implementations either perform optimistic concurrency control or immediately
apply operations in server-lock order. Client and server communicate by sending
JSON-encoded messages over a WebSocket connection.

The client makes use of the [React](https://reactjs.org/),
[Redux](https://redux.js.org/), [Office UI
Fabric](https://developer.microsoft.com/en-us/fabric) and
[D3.js](https://d3js.org/) libraries to provide a user interface for feature
modeling.
The server relies on [FeatJAR](https://github.com/FeatureIDE/FeatJAR) for feature
model representation and XML/DIMACS I/O.
The client-server interface is described in [API.md](API.md).
The [generated documentation](https://ekuiter.github.io/variED/) contains the
Clojure kernel and Java server API references. GitHub Actions rebuilds and
publishes it after documentation-relevant changes to `main`; run
`./gradlew documentation` to generate the same site locally in
`build/documentation-site`.

### Development

These are some notes if you want to set up an IDE for development.

- **WebStorm / VS Code**: Open the `client` directory in WebStorm. Add a *npm* run configuration and specify the `start` script to run the client from within WebStorm. Configuration files for Visual Studio Code are included as well. Use of the yarn, ESLint/TSLint and Debugger for Chrome plugins is recommended.
- **IntelliJ IDEA**: Open the `server` directory in IntelliJ and choose *Import Gradle project*. Choose to *use local gradle distribution* and supply the Gradle home, e.g. `/usr/local/Cellar/gradle/4.9/libexec` (on macOS, this can be determined with `brew info gradle`). On Windows, use `C:\Users\...\.gradle\wrapper\dists\gradle-...-bin\...\gradle-...`. Add a *Gradle* run configuration with Gradle project `server` and task `run` to run the server from within IntelliJ. The `kernel` can also be developed in IntelliJ using [Cursive](https://cursive-ide.com/). Add a *Clojure REPL* run configuration to run the kernel interactively.
